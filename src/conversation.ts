import crypto from "node:crypto";
import { store } from "./state.js";
import { bus } from "./channels/bus.js";
import { runInOrder } from "./channels/webhook-guard.js";
import { understand } from "./agent/index.js";
import { AgentContext, emptyIntent, Intent } from "./agent/intent.js";
import { parseWithRules } from "./agent/rules.js";
import { buildQuote, eurCentsForGel, isQuoteExpired } from "./domain/fees.js";
import { toCents, fromCents, formatEur, formatGel } from "./domain/money.js";
import { Order, transition } from "./domain/order.js";
import { newId, Recipient, User } from "./domain/store.js";
import { getEurGel } from "./rates/nbg.js";
import { config } from "./config.js";
import { ka, statusKa } from "./copy.js";
import { issuePayLink } from "./payments/service.js";
import { IMAGE_MEMORY_MS, recentImage } from "./support/images.js";
import { endHandoff, inHandoff, parseOperatorCommand, startHandoff, wantsBot, wantsHuman } from "./support/handoff.js";
import { quality } from "./support/metrics.js";

/**
 * The chat brain. The AI (or rule parser) only *understands* the message;
 * this file decides what happens next, so money steps stay predictable.
 */
export async function handleIncoming(from: string, text: string, profileName?: string, opts: { voice?: boolean } = {}) {
  // A pick from the saved-recipients list arrives as "rcp_<id>"; read it as that person's name.
  if (text.startsWith("rcp_")) {
    const r = store.recipients.get(text);
    if (r && r.ownerPhone === from) text = r.name;
  }
  const op = config.whatsapp.operatorPhone;
  // A staff number is also a customer. Only explicit, typed commands enter operator mode.
  const typedByOp = Boolean(op) && from === op && !opts.voice;
  const command = typedByOp ? parseOperatorCommand(text) : null;
  const badCommand = typedByOp && !command && /^\/(join|take|end|bot|დასრულება)\b/i.test(text);
  bus.record("in", { to: from, text, ...(command || badCommand ? { operatorNotice: true } : {}) });
  if (command) {
    if (command.to === from) return bus.send({ to: from, operatorNotice: true, text: ka.opSelf });
    return runInOrder(command.to, () => operatorAction(command));
  }
  if (badCommand) {
    return bus.send({ to: from, operatorNotice: true, text: ka.opUsage });
  }
  const user = store.user(from);
  if (profileName && !user.name) user.name = profileName;
  quality.person(from);
  // The customer sees what was heard, so a misheard amount or name is caught before the price is shown.
  if (opts.voice) await bus.send({ to: from, text: ka.voiceHeard(text) });

  // Acknowledging money is independent of support mode and any sender draft.
  const recipientIntent = parseWithRules(text, agentContext(user));
  const receivedBy = store.recipientByPhone(from);
  if (recipientIntent.intent === "received" && receivedBy.length) {
    user.history.push({ role: "user", text });
    await handleRecipient(from, receivedBy, recipientIntent);
    store.save();
    return;
  }

  // Hand-off to a real person: while it lasts the bot stays quiet and forwards everything to the operator.
  if (inHandoff(user)) {
    if (wantsBot(text)) {
      endHandoff(user);
      await reply(user, { text: ka.backToBot });
      if (op) await bus.send({ to: op, operatorNotice: true, text: ka.opEnded(from) });
    } else {
      user.history.push({ role: "user", text });
      if (op) await bus.send({ to: op, operatorNotice: true, text: ka.opForward(from, user.name, text) });
    }
    store.save();
    return;
  }
  if (wantsHuman(text)) {
    if (!op) {
      quality.track("handoff_unavailable");
      await reply(user, { text: ka.operatorUnavailable });
    } else {
      quality.track("handoff_requested");
      quality.person(from, "asked");
      const recent = user.history.slice(-4).filter((h) => h.role === "user").map((h) => h.text);
      startHandoff(user);
      user.history.push({ role: "user", text });
      await reply(user, { text: ka.operator });
      await bus.send({ to: op, operatorNotice: true, text: ka.opNewChat(from, user.name, recent) });
      // The photo they just sent goes along with what the bot read on it, so they don't explain it again.
      const img = recentImage(user);
      if (img) await bus.send({ to: op, operatorNotice: true, text: ka.opImage(from, user.name, img.summary), image: { mediaId: img.mediaId } });
      user.lastImage = undefined;
    }
    store.save();
    return;
  }
  // A recipient name read from a photo is used only after the customer taps "yes"; any other message drops it.
  const pendingName = user.pendingImageName;
  user.pendingImageName = undefined;
  if (text === "btn_name_yes" || text === "btn_name_no") {
    user.lastSeenAt = new Date().toISOString();
    user.history.push({ role: "user", text: text === "btn_name_yes" ? "კი" : "არა" });
    if (text === "btn_name_yes" && pendingName && Date.now() - Date.parse(pendingName.at) < IMAGE_MEMORY_MS) {
      await handleSender(user, { ...emptyIntent("send_money"), recipient_name: pendingName.name });
    } else {
      await reply(user, { text: ka.imageNameDeclined });
    }
    store.save();
    return;
  }
  // An amount heard in a voice note is used only after the customer taps "correct"; any other message drops it.
  const pendingVoice = user.pendingVoiceAmount;
  user.pendingVoiceAmount = undefined;
  if (text === "btn_voice_amount_yes" || text === "btn_voice_amount_no") {
    user.lastSeenAt = new Date().toISOString();
    user.history.push({ role: "user", text: text === "btn_voice_amount_yes" ? "სწორია" : "არასწორია" });
    if (text === "btn_voice_amount_yes" && pendingVoice && Date.now() - Date.parse(pendingVoice.at) < DRAFT_TTL_MS) {
      const stepBefore = user.step;
      await handleSender(user, pendingVoice.intent);
      if (stepBefore === "idle" && user.step !== "idle") quality.track("transfer_started");
    } else {
      await reply(user, { text: ka.voiceAmountType });
    }
    store.save();
    return;
  }
  // An unconfirmed draft expires after 30 minutes of silence, so an old half-finished transfer never resurfaces.
  const now = Date.now();
  if (user.step !== "idle" && user.lastSeenAt && now - Date.parse(user.lastSeenAt) > DRAFT_TTL_MS) {
    quality.track(`abandoned:${user.step}`);
    resetDraft(user);
  }
  user.lastSeenAt = new Date(now).toISOString();
  user.history.push({ role: "user", text });

  const ctx = agentContext(user);
  const { intent, engine } = await understand(text, ctx);
  console.log(`[${engine}] ${from}: ${JSON.stringify(text)} ->`, intent.intent, compact(intent));
  quality.track("message");
  quality.track(`engine:${engine}`);

  // A spoken amount never goes straight into the transfer: similar-sounding numbers get misheard, so the customer confirms it first.
  if (opts.voice && (intent.amount_eur || intent.amount_gel)) {
    user.pendingVoiceAmount = { intent, at: new Date().toISOString() };
    await reply(user, {
      text: ka.voiceAmountCheck(intent.amount_gel ? formatGel(toCents(intent.amount_gel)) : formatEur(toCents(intent.amount_eur!))),
      buttons: [
        { id: "btn_voice_amount_yes", title: "სწორია" },
        { id: "btn_voice_amount_no", title: "არასწორია" },
      ],
    });
    store.save();
    return;
  }

  // A spoken "yes" never confirms a price: the customer taps the button, so a misheard word can't start a payment.
  if (opts.voice && intent.intent === "confirm" && user.step === "awaiting_confirm") {
    await reply(user, {
      text: ka.voiceConfirmTap,
      buttons: [
        { id: "btn_confirm", title: "დადასტურება" },
        { id: "btn_cancel", title: "გაუქმება" },
      ],
    });
    store.save();
    return;
  }

  // Informational answers never touch a sender's draft or recipient routing.
  if (intent.intent === "ask_fees" || intent.intent === "ask_limits" || intent.intent === "ask_timing") {
    await reply(user, { text: intent.intent === "ask_fees" ? ka.feesAnswer() : intent.intent === "ask_limits" ? ka.limitsAnswer() : ka.timingAnswer });
    store.save();
    return;
  }

  // Messages from a recipient (someone who was added by a sender).
  const asRecipient = store.recipientByPhone(from);
  if (
    asRecipient.length &&
    ((intent.intent === "received") || (
      store.recipientsOf(from).length === 0 &&
      user.step === "idle" &&
      !startsOwnTransfer(text, intent, asRecipient)
    ))
  ) {
    await handleRecipient(from, asRecipient, intent);
    store.save();
    return;
  }

  const stepBefore = user.step;
  await handleSender(user, intent, text);
  if (stepBefore === "idle" && user.step !== "idle") quality.track("transfer_started");
  store.save();
}

/**
 * Someone who once received money can also send money. A restart word ("ახალი"), a transfer request
 * ("300 ევრო ანას", "იგივე") or a greeting switches them to the sender flow; only "received"/help-style
 * messages stay in the recipient flow. A greeting stays there while their card is still missing,
 * so they get the add-card link again.
 */
function startsOwnTransfer(text: string, intent: Intent, asRecipient: Recipient[]) {
  if (RESTART_WORDS.includes(text.trim().toLowerCase())) return true;
  if (intent.intent === "send_money" || intent.intent === "repeat_last") return true;
  if (intent.amount_eur || intent.amount_gel) return true;
  if (intent.intent === "greeting") return asRecipient.every((r) => r.payout);
  return false;
}

export type OperatorCommand = Exclude<ReturnType<typeof parseOperatorCommand>, null>;

/**
 * What the operator does in a customer's chat: "+995… text" answers, "/join" takes the chat over, "/end" hands it back.
 * The same steps run from the operator's WhatsApp and from the web inbox; only WhatsApp gets the short acknowledgements.
 * `delivered` is false when WhatsApp refused the reply (for example the customer last wrote more than 24 hours ago).
 */
export async function operatorAction(cmd: OperatorCommand, via: "whatsapp" | "inbox" = "whatsapp"): Promise<{ ok: boolean; delivered?: boolean }> {
  const op = config.whatsapp.operatorPhone;
  const tell = async (text: string) => {
    if (via === "whatsapp" && op) await bus.send({ to: op, operatorNotice: true, text });
  };
  const customer = store.users.get(cmd.to);
  if (!customer) {
    await tell(ka.opUnknown(cmd.to));
    return { ok: false };
  }
  if (cmd.kind === "end") {
    endHandoff(customer);
    store.save();
    const delivered = await reply(customer, { text: ka.operatorEnded });
    await tell(ka.opEnded(cmd.to));
    return { ok: true, delivered };
  }
  const waiting = inHandoff(customer);
  startHandoff(customer); // proactively joining or replying always pauses automatic conversation replies
  store.save();
  let delivered = true;
  if (!waiting) {
    quality.track("handoff_operator");
    delivered = await reply(customer, { text: ka.operatorJoined });
  }
  if (cmd.kind === "join") {
    const recent = customer.history.slice(-8).map((h) => `${h.role}: ${h.text}`);
    await tell(ka.opNewChat(cmd.to, customer.name, recent));
    return { ok: true, delivered };
  }
  if (cmd.kind !== "reply") return { ok: true, delivered };
  delivered = await reply(customer, { text: ka.operatorPrefix + cmd.text });
  store.save();
  if (delivered) await tell(ka.opSent(cmd.to));
  return { ok: true, delivered };
}

const DRAFT_TTL_MS = 30 * 60_000;
const RESTART_WORDS = ["თავიდან", "ახალი", "ახლიდან", "restart", "/start", "start", "tavidan", "axali"];

function resetDraft(user: User) {
  user.draft = {};
  user.step = "idle";
}

/** "+995599123456" → "+995 ••• 456" for list descriptions. */
const maskPhone = (p: string) => (p.length > 7 ? `${p.slice(0, 4)} ••• ${p.slice(-3)}` : p);

const inLimits = (cents: number) => cents <= config.maxTransferEur * 100 && cents >= config.minTransferEur * 100;

async function reply(user: User, msg: Omit<Parameters<typeof bus.send>[0], "to">) {
  user.history.push({ role: "assistant", text: msg.text });
  return bus.send({ ...msg, to: user.phone });
}

async function handleRecipient(phone: string, recs: Recipient[], intent: Intent) {
  const user = store.user(phone);
  if (intent.intent === "received" || intent.intent === "confirm") {
    const ids = new Set(recs.map((r) => r.id));
    const order = [...store.orders.values()]
      .filter((o) => ids.has(o.recipientId) && o.status === "paid_out")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (order) {
      transition(order, "confirmed", "Recipient tapped “received”");
      store.save();
      bus.orderChanged(order.id);
      await reply(user, { text: ka.thanksRecipient });
      const sender = store.user(order.senderPhone);
      const r = store.recipients.get(order.recipientId);
      if (!r) return;
      await reply(sender, { text: ka.confirmedSender(r.name), buttons: [{ id: "btn_repeat", title: "იგივე" }] });
      return;
    }
    const confirmed = [...store.orders.values()].some((o) => ids.has(o.recipientId) && o.status === "confirmed");
    return reply(user, { text: confirmed ? ka.receiptAlreadyConfirmed : ka.noPayoutToConfirm });
  }
  // Money waiting and no card yet: send the add-card link again (also opens WhatsApp's 24-hour window).
  const waiting = recs.find((r) => !r.payout);
  if (waiting) {
    const sender = store.user(waiting.ownerPhone);
    await reply(user, {
      text: ka.inviteRecipient(waiting.name, sender.name || "თქვენი ახლობელი"),
      link: { url: `${config.publicUrl}/r/${waiting.inviteToken}`, label: "ბარათის დამატება" },
    });
    return;
  }
  await reply(user, { text: ka.recipientHelp });
}

async function handleSender(user: User, intent: Intent, said = "") {
  const d = user.draft;

  // Explicit restart words, or a greeting with nothing else in it, start a fresh conversation.
  const lastText = (user.history.at(-1)?.text ?? "").trim().toLowerCase();
  const bareGreeting =
    intent.intent === "greeting" && !intent.amount_eur && !intent.amount_gel && !intent.recipient_name && !intent.recipient_phone;
  if (bareGreeting || RESTART_WORDS.includes(lastText)) {
    resetDraft(user);
    return reply(user, { text: ka.welcome });
  }

  // "Send the link again": re-send the payment link of the latest unpaid order, with a fresh token.
  if (/ლინკ|ბმულ|\blink/i.test(lastText) && !intent.amount_eur && !intent.amount_gel) {
    const unpaid = [...store.orders.values()]
      .filter((o) => o.senderPhone === user.phone && o.status === "awaiting_payment")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (unpaid) {
      const url = issuePayLink(unpaid);
      store.save();
      return reply(user, {
        text: ka.payLinkAgain,
        link: { url, label: `გადახდა €${fromCents(unpaid.quote.totalCents).toFixed(2)}` },
      });
    }
  }

  switch (intent.intent) {
    case "help":
      return reply(user, { text: ka.help });
    case "cancel":
      if (user.step !== "idle") quality.track(`cancelled:${user.step}`);
      user.draft = {};
      user.step = "idle";
      return reply(user, { text: ka.cancelled });
    case "status": {
      const last = store.lastOrderOf(user.phone);
      return reply(user, { text: last ? ka.status(statusKa[last.status]) : ka.noOrders });
    }
    case "repeat_last": {
      const last = store.lastOrderOf(user.phone);
      if (!last) return reply(user, { text: ka.nothingToRepeat });
      const originalRecipient = store.recipients.get(last.recipientId);
      const changedRecipient = intent.recipient_name ? findRecipient(user.phone, intent.recipient_name) : undefined;
      user.draft = {
        ...(last.quote.fixedPayout ? { targetGelCents: last.quote.payoutCents } : { amountCents: last.quote.amountCents }),
        ...(intent.recipient_name
          ? changedRecipient ? { recipientId: changedRecipient.id } : { newRecipientName: intent.recipient_name }
          : originalRecipient?.ownerPhone === user.phone ? { recipientId: originalRecipient.id } : {}),
        payoutCurrency: intent.payout_currency ?? last.quote.payoutCurrency,
      };
      // A new amount in the same message wins ("same, but 200").
      if (intent.amount_eur) {
        if (intent.amount_eur > config.maxTransferEur) return reply(user, { text: ka.amountTooHigh() });
        if (intent.amount_eur < config.minTransferEur) return reply(user, { text: ka.amountTooLow() });
        user.draft.amountCents = toCents(intent.amount_eur);
        user.draft.targetGelCents = undefined;
      } else if (intent.amount_gel) {
        user.draft.amountCents = undefined;
        user.draft.targetGelCents = toCents(intent.amount_gel);
        user.draft.payoutCurrency = "GEL";
      }
      if (user.draft.payoutCurrency === "EUR" && user.draft.targetGelCents) {
        user.draft.amountCents = last.quote.amountCents;
        user.draft.targetGelCents = undefined;
      }
      if (intent.recipient_phone && user.draft.newRecipientName) {
        const r = addRecipient(user, user.draft.newRecipientName, intent.recipient_phone);
        user.draft.recipientId = r.id;
        user.draft.newRecipientName = undefined;
        await inviteRecipient(user, r);
      }
      return advance(user);
    }
    case "confirm":
      if (user.step === "awaiting_confirm" && d.quote) return confirm(user);
      break;
  }

  if (intent.destination_country && intent.destination_country !== "GE") {
    return reply(user, { text: ka.onlyGeorgia });
  }

  // Merge whatever the message told us into the draft, then ask for the next missing piece.
  // Limits are checked here in code, whatever the AI or rule parser read.
  if (intent.amount_eur) {
    const tooHigh = intent.amount_eur > config.maxTransferEur;
    if (tooHigh || intent.amount_eur < config.minTransferEur) {
      if (intent.recipient_name && !d.recipientId && !d.newRecipientName) d.newRecipientName = intent.recipient_name;
      user.step = "need_amount";
      d.amountCents = undefined;
      d.quote = undefined;
      return reply(user, { text: tooHigh ? ka.amountTooHigh() : ka.amountTooLow() });
    }
  }

  let changed = false;
  if (intent.amount_eur) {
    d.amountCents = toCents(intent.amount_eur);
    d.targetGelCents = undefined;
    changed = true;
  } else if (intent.amount_gel) {
    // "1600 ლარი": the recipient gets exactly that; euros are worked out (and limit-checked) in advance().
    d.targetGelCents = toCents(intent.amount_gel);
    d.amountCents = undefined;
    d.payoutCurrency = "GEL";
    changed = true;
  }
  if (intent.recipient_name) {
    const known = findRecipient(user.phone, intent.recipient_name);
    if (known) {
      d.recipientId = known.id;
      d.newRecipientName = undefined;
    } else {
      d.recipientId = undefined;
      d.newRecipientName = intent.recipient_name;
    }
    changed = true;
  }
  if (intent.recipient_phone && d.newRecipientName) {
    const r = addRecipient(user, d.newRecipientName, intent.recipient_phone);
    d.recipientId = r.id;
    d.newRecipientName = undefined;
    changed = true;
    await inviteRecipient(user, r);
  }
  if (intent.payout_currency && !(d.targetGelCents && intent.payout_currency === "EUR")) {
    d.payoutCurrency = intent.payout_currency;
    changed = true;
  }
  if (changed) d.quote = undefined; // any change needs a fresh price

  if (!changed && user.step === "idle" && intent.intent !== "send_money") {
    if (intent.intent !== "greeting") quality.missed(said, user.step);
    return reply(user, { text: intent.intent === "greeting" ? ka.welcome : ka.notUnderstood });
  }
  return advance(user);
}

/** Asks for the next missing detail, or shows the price when everything is known. */
async function advance(user: User) {
  const d = user.draft;
  // Every path to a quote goes through here, so a stored amount outside the limits can never be priced.
  // A lari target is converted at today's NBG rate so the euro limits apply to it too.
  if (d.targetGelCents) {
    const rate = await getEurGel();
    const eurCents = eurCentsForGel(d.targetGelCents, rate.eurGel);
    if (!inLimits(eurCents)) {
      const gelCents = d.targetGelCents;
      d.targetGelCents = undefined;
      d.quote = undefined;
      user.step = "need_amount";
      const tooHigh = eurCents > config.maxTransferEur * 100;
      return reply(user, { text: tooHigh ? ka.gelTooHigh(gelCents, eurCents) : ka.gelTooLow(gelCents, eurCents) });
    }
  }
  if (d.amountCents && !inLimits(d.amountCents)) {
    const tooHigh = d.amountCents > config.maxTransferEur * 100;
    d.amountCents = undefined;
    d.quote = undefined;
    user.step = "need_amount";
    return reply(user, { text: tooHigh ? ka.amountTooHigh() : ka.amountTooLow() });
  }
  if (!d.amountCents && !d.targetGelCents) {
    user.step = "need_amount";
    return reply(user, { text: ka.askAmount });
  }
  if (!d.recipientId && !d.newRecipientName) {
    user.step = "need_recipient";
    const known = store.recipientsOf(user.phone).slice(0, 10);
    if (!known.length) return reply(user, { text: ka.askRecipient });
    return reply(user, {
      text: ka.askRecipientPick,
      list: {
        button: ka.pickRecipientButton,
        rows: known.map((r) => ({
          id: r.id,
          title: r.name,
          description: [maskPhone(r.phone), r.payout ? `${r.payout.bank} ${r.payout.masked}` : "ბარათი ჯერ არ დაუმატებია"].join(" · "),
        })),
      },
    });
  }
  if (!d.recipientId && d.newRecipientName) {
    user.step = "need_recipient_phone";
    const shown = d.targetGelCents ? formatGel(d.targetGelCents) : d.amountCents ? formatEur(d.amountCents) : undefined;
    return reply(user, { text: ka.askRecipientPhone(d.newRecipientName, shown) });
  }
  const recipient = store.recipients.get(d.recipientId!)!;
  if (!d.payoutCurrency) {
    user.step = "need_payout_currency";
    const today = await getEurGel();
    return reply(user, {
      text: ka.askCurrency(recipient.name),
      list: {
        button: ka.pickCurrencyButton,
        rows: [
          { id: "btn_gel", title: "ლარი ₾", description: `1 € = ${today.eurGel.toFixed(4)} ₾ · ეროვნული ბანკის კურსი` },
          { id: "btn_eur", title: "ევრო €", description: "ევროში, კონვერტაციის გარეშე" },
        ],
      },
    });
  }
  const rate = await getEurGel();
  d.quote = buildQuote({
    ...(d.targetGelCents ? { targetGelCents: d.targetGelCents } : { amountCents: d.amountCents }),
    payoutCurrency: d.payoutCurrency,
    eurGel: rate.eurGel,
    rateSource: rate.source,
    policy: { percent: config.feePercent, minCents: toCents(config.feeMinEur) },
    ttlMinutes: config.quoteTtlMinutes,
  });
  user.step = "awaiting_confirm";
  quality.track("quote_shown");
  return reply(user, {
    text: ka.quote(d.quote, recipient.name),
    buttons: [
      { id: "btn_confirm", title: "დადასტურება" },
      { id: "btn_cancel", title: "გაუქმება" },
    ],
  });
}

async function confirm(user: User) {
  const d = user.draft;
  // Last guard before an order exists: the quoted amount must still be inside the limits.
  if (!inLimits(d.quote!.amountCents)) {
    d.quote = undefined;
    return advance(user);
  }
  if (isQuoteExpired(d.quote!)) {
    await reply(user, { text: ka.expired });
    d.quote = undefined;
    return advance(user);
  }
  const order: Order = {
    id: newId("ord"),
    senderPhone: user.phone,
    recipientId: d.recipientId!,
    quote: d.quote!,
    status: "awaiting_payment",
    createdAt: new Date().toISOString(),
    events: [{ at: new Date().toISOString(), status: "awaiting_payment", note: "Sender confirmed the price in chat" }],
  };
  store.orders.set(order.id, order);
  user.draft = {};
  user.step = "idle";
  bus.orderChanged(order.id);
  const url = issuePayLink(order);
  store.save();
  return reply(user, {
    text: user.kycVerified && user.savedCard ? ka.payLinkReturning(user.savedCard) : ka.payLink,
    link: { url, label: `გადახდა €${fromCents(order.quote.totalCents).toFixed(2)}` },
  });
}

function findRecipient(ownerPhone: string, name: string): Recipient | undefined {
  const n = name.trim().toLowerCase();
  return store
    .recipientsOf(ownerPhone)
    .find((r) => r.name.toLowerCase() === n || r.name.toLowerCase().startsWith(n) || n.startsWith(r.name.toLowerCase()));
}

function addRecipient(user: User, name: string, phone: string): Recipient {
  const existing = store.recipientsOf(user.phone).find((r) => r.phone === phone);
  if (existing) {
    // Same phone, new name ("ხატია უზარაშვილი" on a number saved as "გოჩა"): the sender's latest words win.
    if (existing.name !== name) existing.name = name;
    return existing;
  }
  const r: Recipient = {
    id: newId("rcp"),
    ownerPhone: user.phone,
    name,
    phone,
    inviteToken: crypto.randomBytes(8).toString("hex"),
  };
  store.recipients.set(r.id, r);
  // A simulator sender's recipient lives in the simulator too (no real WhatsApp messages to demo numbers).
  if (bus.isSimulator(user.phone)) bus.markSimulator(phone);
  return r;
}

async function inviteRecipient(sender: User, r: Recipient) {
  if (r.payout) return;
  await bus.send({
    to: r.phone,
    recipientNotification: true,
    text: ka.inviteRecipient(r.name, sender.name || "თქვენი ახლობელი"),
    link: { url: `${config.publicUrl}/r/${r.inviteToken}`, label: "ბარათის დამატება" },
  });
}

function agentContext(user: User): AgentContext {
  const last = store.lastOrderOf(user.phone);
  const lastR = last ? store.recipients.get(last.recipientId) : undefined;
  return {
    step: user.step,
    knownRecipients: store.recipientsOf(user.phone).map((r) => ({ name: r.name, phone: r.phone })),
    lastTransfer:
      last && lastR
        ? { amountEur: fromCents(last.quote.amountCents), recipientName: lastR.name, currency: last.quote.payoutCurrency }
        : undefined,
    recentChat: user.history,
  };
}

const compact = (i: Intent) => Object.fromEntries(Object.entries(i).filter(([k, v]) => k !== "intent" && v !== null));
