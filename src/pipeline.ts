import { store } from "./state.js";
import { bus } from "./channels/bus.js";
import { Order, transition } from "./domain/order.js";
import { sendToExchange } from "./chain/solana.js";
import { exchangeAndPayout } from "./partners/exchange.js";
import { formatAmount } from "./domain/money.js";
import { ka } from "./copy.js";
import { config } from "./config.js";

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
  store.ledger.post(order.id, "Card payment received", "card_clearing", "customer_liability", q.amountCents);
  store.ledger.post(order.id, "OnTetri fee", "card_clearing", "fee_revenue", q.feeCents);
  save(order);
  await bus.send({ to: order.senderPhone, text: ka.paidSender });

  // 2. On-ramp turns euros into EURC; OnTetri's wallet sends it to the Georgian exchange on Solana.
  try {
    await sleep(delay);
    const tx = await sendToExchange(q.amountCents);
    order.chainTx = tx;
    transition(
      order,
      "on_chain",
      tx.mode === "devnet" ? "Test EURC sent on Solana devnet" : "Stablecoin transfer (simulated)",
      tx.explorerUrl || undefined,
    );
    store.ledger.post(order.id, "EURC sent to exchange", "eurc_in_transit", "card_clearing", q.amountCents);
    save(order);
  } catch (err) {
    await refund(order, `Solana transfer failed: ${(err as Error).message}`);
    return;
  }

  // 3. Exchange receives EURC and converts at the NBG rate (or keeps euros).
  await sleep(delay);
  transition(
    order,
    "exchanged",
    q.payoutCurrency === "GEL"
      ? `Converted to lari at ${q.rate?.toFixed(4)} (${q.rateSource})`
      : "Kept in euros, no conversion",
  );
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
    text: ka.paidOutRecipient(amount, senderName(order), recipient.payout.masked),
    buttons: [{ id: "btn_received", title: "მივიღე" }],
  });
  await bus.send({ to: order.senderPhone, text: ka.paidOutSender(recipient.name, amount, recipient.payout.masked) });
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
