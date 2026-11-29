import { store } from "./state.js";
import { bus } from "./channels/bus.js";
import { Order, transition } from "./domain/order.js";
import { sendToExchange } from "./chain/solana.js";
import { exchangeAndPayout } from "./partners/exchange.js";
import { formatAmount } from "./domain/money.js";
import { ka } from "./copy.js";
import { config } from "./config.js";
import { getMarket } from "./rates/market.js";
import { computeEconomics } from "./domain/economics.js";
import { formatEur, toCents } from "./domain/money.js";

const senderName = (o: Order) => store.users.get(o.senderPhone)?.name || "თქვენი ახლობელი";

function save(o: Order) {
  store.save();
  bus.orderChanged(o.id);
}

/** Runs after the card payment succeeds: Solana transfer -> exchange -> payout. */
export async function runAfterPayment(orderId: string, opts: { stepDelayMs?: number } = {}) {
  const delay = opts.stepDelayMs ?? config.pipelineDelayMs;
  const order = store.orders.get(orderId);
  if (!order) throw new Error(`Unknown order ${orderId}`);
  const q = order.quote;

  // 1. Money arrives from the card: we owe the recipient the amount, and earn the fee.
  store.ledger.post(order.id, "Payment received", "card_clearing", "customer_liability", q.amountCents);
  store.ledger.post(order.id, "OnTetri fee", "card_clearing", "fee_revenue", q.feeCents);
  if (order.cardExtraCents) store.ledger.post(order.id, "Card payment fee", "card_clearing", "fee_revenue", order.cardExtraCents);
  save(order);
  await bus.send({ to: order.senderPhone, text: ka.paidSender });

  // 2. On-ramp turns euros into EURC; OnTetri's wallet sends it to the Georgian exchange on Solana.
  try {
    await sleep(delay);
    const market = await getMarket();
    if (config.stripe.enabled && (order.stripePaymentIntentId || order.stripeBankIntentId)) {
      // Real card fee from Stripe (imported here to avoid a module cycle).
      const { fetchStripeFee } = await import("./payments/stripe.js");
      await fetchStripeFee(order).catch((e) => console.warn("Stripe fee lookup failed:", e.message));
    }
    const tx = await sendToExchange(q.amountCents);
    order.chainTx = { signature: tx.signature, explorerUrl: tx.explorerUrl, mode: tx.mode, ...(tx.ref ? { ref: tx.ref } : {}) };
    const how =
      tx.mode === "circle"
        ? `minted by Circle (sandbox, transfer ${tx.ref}) and sent on Solana devnet`
        : `minted 1:1 and sent ${tx.mode === "devnet" ? "on Solana devnet (test token)" : "(Solana simulated)"}` +
          (tx.fallbackReason ? `; Circle unavailable: ${tx.fallbackReason}` : "");
    const peg = market.eurcEur ? ` (Kraken EURC/EUR ${market.eurcEur.bid.toFixed(4)}/${market.eurcEur.ask.toFixed(4)})` : "";
    const fee = market.solEur ? `, network fee ${tx.feeLamports} lamports ≈ €${((tx.feeLamports / 1e9) * market.solEur.price).toFixed(5)}` : `, network fee ${tx.feeLamports} lamports`;
    transition(
      order,
      "on_chain",
      `${(q.amountCents / 100).toFixed(2)} EURC ${how}${peg}${tx.mode === "circle" ? ", network fee paid by Circle" : fee}`,
      tx.explorerUrl || undefined,
    );
    order.economics = computeEconomics({
      amountCents: q.amountCents,
      feeCents: q.feeCents + (order.cardExtraCents ?? 0),
      totalCents: q.totalCents + (order.cardExtraCents ?? 0),
      payoutCurrency: q.payoutCurrency,
      payoutCents: q.payoutCents,
      nbgRate: q.rate,
      stripeFeeCents: order.stripeFeeCents,
      stripeFeeNote: order.stripeFeeNote,
      onrampFeePct: config.onrampFeePct,
      exchangeSpreadPct: config.exchangeSpreadPct,
      payoutFeeGelCents: toCents(config.payoutFeeGel),
      pegBid: market.eurcEur?.bid ?? null,
      marketEurcGel: market.eurcGel?.price ?? null,
      networkFeeLamports: tx.feeLamports,
      solEur: market.solEur?.price ?? null,
    });
    store.ledger.post(order.id, "EURC sent to exchange", "eurc_in_transit", "card_clearing", q.amountCents);
    save(order);
  } catch (err) {
    await refund(order, `Solana transfer failed: ${(err as Error).message}`);
    return;
  }

  // 3. Exchange receives EURC and converts at the NBG rate (or keeps euros).
  await sleep(delay);
  const ec = order.economics!;
  const spread = config.exchangeSpreadPct;
  transition(
    order,
    "exchanged",
    q.payoutCurrency === "GEL"
      ? `Exchange sold ${ec.eurcSent.toFixed(2)} EURC at ${ec.exchangeRate?.toFixed(4)} GEL (NBG ${q.rate?.toFixed(4)} minus ${spread}% spread` +
          `${ec.marketEurcGel ? `; market EURC/GEL ${ec.marketEurcGel}` : ""}). OnTetri covers ${formatEur(ec.fxCostCents)} so the recipient gets exactly the quoted lari`
      : `Exchange redeemed ${ec.eurcSent.toFixed(2)} EURC to EUR (${spread}% spread). OnTetri covers ${formatEur(ec.fxCostCents)}`,
  );
  // Costs come out of OnTetri's own money; the recipient's amount never changes.
  const costs: [string, number][] = [
    [`Payment processing (${ec.stripeFeeNote?.startsWith("Tink") ? "Tink" : "Stripe"}${ec.stripeFeeSource === "estimate" ? ", estimated" : ""})`, ec.stripeFeeCents],
    ["On-ramp fee (EUR to EURC)", ec.onrampFeeCents],
    ["Exchange spread vs NBG rate", ec.fxCostCents],
    ["Bank payout fee", ec.payoutFeeCents],
  ];
  for (const [memo, cents] of costs) if (cents > 0) store.ledger.post(order.id, memo, "processing_costs", "card_clearing", cents);
  save(order);

  await tryPayout(order, delay);
}

/** Pays out if the recipient has added a card/IBAN; otherwise waits and reminds them. */
export async function tryPayout(order: Order, delay = config.pipelineDelayMs) {
  const recipient = store.recipients.get(order.recipientId)!;
  if (!recipient.payout) {
    if (order.status !== "waiting_for_recipient_details") {
      transition(order, "waiting_for_recipient_details", "Recipient hasn't added a card or IBAN yet");
      save(order);
      await bus.send({ to: order.senderPhone, text: ka.waitingForDetailsSender(recipient.name) });
      await bus.send({
        to: recipient.phone,
        recipientNotification: true,
        text: ka.reminderRecipient(senderName(order)),
        link: { url: `${config.publicUrl}/r/${recipient.inviteToken}`, label: "ბარათის დამატება" },
      });
    }
    return;
  }

  const q = order.quote;
  const { payoutRef } = await exchangeAndPayout({
    orderId: order.id,
    payoutCents: q.payoutCents,
    currency: q.payoutCurrency,
    destination: recipient.payout,
    delayMs: delay,
  });
  order.payoutRef = payoutRef;
  transition(order, "paid_out", `Paid to ${recipient.payout.bank} ${recipient.payout.masked} (ref ${payoutRef})`);
  store.ledger.post(order.id, "Paid out to recipient", "customer_liability", "eurc_in_transit", q.amountCents);
  save(order);

  const amount = formatAmount(q.payoutCents, q.payoutCurrency);
  await bus.send({
    to: recipient.phone,
    recipientNotification: true,
    text: ka.paidOutRecipient(amount, senderName(order), recipient.payout.masked),
    buttons: [{ id: "btn_received", title: "მივიღე" }],
  });
  await bus.send({
    to: order.senderPhone,
    text: ka.receipt({
      name: recipient.name,
      masked: recipient.payout.masked,
      q,
      cardExtraCents: order.cardExtraCents,
      at: new Date(),
      ref: order.id.replace(/^ord_/, "").toUpperCase(),
    }),
  });
}

/** Called when a recipient adds their card: pays out any orders that were waiting. */
export async function resumeWaitingOrders(recipientId: string) {
  for (const o of store.orders.values()) {
    if (o.recipientId === recipientId && o.status === "waiting_for_recipient_details") {
      await tryPayout(o);
    }
  }
}

async function refund(order: Order, reason: string) {
  transition(order, "refunded", reason);
  // Reverse whatever was posted for this order.
  for (const e of store.ledger.entries.filter((x) => x.orderId === order.id)) {
    store.ledger.post(order.id, `Reversal: ${e.memo}`, e.credit, e.debit, e.amountCents);
  }
  save(order);
  await bus.send({ to: order.senderPhone, text: ka.refundedSender });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
