import { store } from "../state.js";
import { bus } from "../channels/bus.js";
import { fetchWhatsAppMedia } from "../channels/whatsapp.js";
import { ImageReading, readImage } from "../agent/vision.js";
import { config } from "../config.js";
import { ka, statusKa } from "../copy.js";
import { formatEur } from "../domain/money.js";
import { Order } from "../domain/order.js";
import { User } from "../domain/store.js";
import { luhnOk } from "../payments/service.js";
import { inHandoff } from "./handoff.js";
import { quality } from "./metrics.js";

/**
 * Photos from customers. The vision model only says what is visible; everything the customer reads comes from
 * copy.ts, and nothing here can move money:
 * - a payment-error screenshot gets an explanation and a next step;
 * - a receipt's amount/date/number help find the transfer, but only the payment provider can mark it paid;
 * - a recipient name is used only after the customer taps "yes"; an IBAN is never taken from chat;
 * - card photos are refused and never passed on or remembered;
 * - the operator gets the photo with a short summary, so the customer does not repeat themselves.
 * An unclear photo gets a question, never a guess.
 */
export interface IncomingImage {
  mediaId: string;
  mime?: string;
  caption?: string;
}

export interface ImageDeps {
  fetchMedia?: (mediaId: string) => Promise<{ bytes: Buffer; mime: string }>;
  read?: (bytes: Buffer, mime: string) => Promise<{ reading: ImageReading } | null>;
  /** Asks the payment provider whether the order is paid. The photo itself never counts. */
  verifyPayment?: (order: Order) => Promise<void>;
}

export const IMAGE_MEMORY_MS = 30 * 60_000;

/** Masks anything that looks like a card number (Luhn-valid 13–19 digits) or a security code. */
export function scrubCardData(text: string): string {
  return text
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, (m) => (luhnOk(m.replace(/\D/g, "")) ? "•••• ••••" : m))
    .replace(/\b(cvv2?|cvc2?|cid)\b\W{0,3}\d{3,4}\b/gi, "$1 •••");
}

/** ISO 13616 check (mod 97). A misread character almost always fails it, so a wrong IBAN is not shown as if it were right. */
export function validIban(raw: string): string | null {
  const iban = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return null;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1 ? iban : null;
}
export const maskIban = (iban: string) => `${iban.slice(0, 4)} •••• ${iban.slice(-4)}`;

const clean = (v: string | null, max: number) => {
  const t = scrubCardData((v ?? "").replace(/\s+/g, " ").trim());
  return t ? t.slice(0, max) : null;
};

/** A person's name: letters (any script), spaces, hyphens, apostrophes and dots only, 2–60 characters. */
const cleanName = (v: string | null) => {
  const t = (v ?? "").replace(/\s+/g, " ").trim();
  return /^[\p{L}][\p{L} .'’-]{1,59}$/u.test(t) ? t : null;
};

async function verifyWithProvider(order: Order) {
  const ids = [order.stripePaymentIntentId, order.stripeBankIntentId].filter(Boolean) as string[];
  if (!config.stripe.enabled || !ids.length) return;
  const { settleIntent } = await import("../payments/stripe.js");
  for (const id of ids) if ((await settleIntent(id)).paid) return;
}

async function say(user: User, msg: Omit<Parameters<typeof bus.send>[0], "to">) {
  user.history.push({ role: "assistant", text: msg.text });
  await bus.send({ ...msg, to: user.phone });
}

function remember(user: User, image: IncomingImage, summary: string) {
  user.lastImage = { mediaId: image.mediaId, summary: summary + (image.caption ? ka.sumCaption(scrubCardData(image.caption).slice(0, 300)) : ""), at: new Date().toISOString() };
}

/** The customer's latest photo, if recent enough to still matter to an operator. */
export function recentImage(user: User, now = Date.now()) {
  const img = user.lastImage;
  return img && now - Date.parse(img.at) < IMAGE_MEMORY_MS ? img : undefined;
}

export async function handleIncomingImage(from: string, image: IncomingImage, profileName?: string, deps: ImageDeps = {}) {
  const user = store.user(from);
  quality.person(from);
  if (profileName && !user.name) user.name = profileName;
  user.history.push({ role: "user", text: "[ფოტო]" });
  user.pendingImageName = undefined; // a new photo replaces an unanswered question about the previous one
  const op = config.whatsapp.operatorPhone;
  const canHuman = Boolean(op);

  let reading: ImageReading | null = null;
  try {
    const { bytes, mime } = await (deps.fetchMedia ?? fetchWhatsAppMedia)(image.mediaId);
    reading = (await (deps.read ?? readImage)(bytes, mime))?.reading ?? null;
  } catch (err) {
    console.warn(`[image] ${from}: could not read the photo:`, (err as Error).message);
  }
  console.log(`[image] ${from}: ${reading ? `${reading.kind}${reading.confident ? "" : " (not confident)"}` : "no reading"}`);

  // A card photo is never passed on, summarized or remembered, whoever is handling the chat; the inbox gets no picture either.
  if (reading?.kind === "payment_card") {
    bus.record("in", { to: from, text: "[ფოტო]" });
    quality.track("photo:card");
    user.lastImage = undefined;
    await say(user, { text: ka.imageCard });
    if (op && inHandoff(user)) await bus.send({ to: op, operatorNotice: true, text: ka.opCardWithheld(from) });
    store.save();
    return;
  }

  bus.record("in", { to: from, text: image.caption ? `[ფოტო] ${scrubCardData(image.caption).slice(0, 300)}` : "[ფოტო]", image: { mediaId: image.mediaId } });
  const result = reading && reading.confident && reading.kind !== "unreadable" ? await interpret(user, reading, canHuman, deps) : null;
  quality.track(result ? "photo:read" : reading ? "photo:unclear" : "photo:unavailable");
  const summary = result?.summary ?? ka.sumUnread;
  remember(user, image, summary);

  // A person is already handling this chat: the bot stays quiet and hands over the photo with what it read.
  if (inHandoff(user)) {
    if (op) {
      await bus.send({ to: op, operatorNotice: true, text: ka.opImage(from, user.name, user.lastImage!.summary), image: { mediaId: image.mediaId } });
      user.lastImage = undefined;
    }
    store.save();
    return;
  }

  if (result) {
    if (result.pendingName) user.pendingImageName = { name: result.pendingName, at: new Date().toISOString() };
    await say(user, result.reply);
  } else if (reading) {
    await say(user, { text: ka.imageUnclear, ...(canHuman ? { buttons: [HUMAN] } : {}) });
  } else {
    await say(user, { text: ka.imageUnavailable(canHuman), ...(canHuman ? { buttons: [HUMAN] } : {}) });
  }
  store.save();
}

const HUMAN = { id: "ოპერატორი", title: "ოპერატორი" };
const PAY_LINK = { id: "ლინკი", title: "გადახდის ბმული" };

interface Interpreted {
  reply: Omit<Parameters<typeof bus.send>[0], "to">;
  summary: string;
  pendingName?: string;
}

/** Turns a confident reading into a reply and an operator summary. Returns null when there is nothing solid to say. */
async function interpret(user: User, r: ImageReading, canHuman: boolean, deps: ImageDeps): Promise<Interpreted | null> {
  const human = canHuman ? [HUMAN] : [];
  if (r.kind === "payment_error") {
    const [explain, next] = ka.imageError[r.error_category ?? "unknown"] ?? ka.imageError["unknown"]!;
    const seen = clean(r.visible_text, 200);
    const unpaid = [...store.orders.values()].some((o) => o.senderPhone === user.phone && o.status === "awaiting_payment");
    const buttons = [...(unpaid ? [PAY_LINK] : []), ...human];
    return {
      reply: { text: ka.imagePaymentError(explain, next, seen, canHuman), ...(buttons.length ? { buttons } : {}) },
      summary: ka.sumError(explain, seen),
    };
  }

  if (r.kind === "transfer_receipt") {
    const amount = r.amount !== null && Number.isFinite(r.amount) && r.amount > 0 ? r.amount : null;
    const currency = clean(r.currency, 5)?.toUpperCase() ?? null;
    const found = [
      ...(amount !== null ? [`თანხა — ${amount.toFixed(2)}${currency ? ` ${currency}` : ""}`] : []),
      ...(clean(r.date, 40) ? [`თარიღი — ${clean(r.date, 40)}`] : []),
      ...(clean(r.reference, 60) ? [`ნომერი — ${clean(r.reference, 60)}`] : []),
    ];
    if (!found.length) return null;
    const mine = [...store.orders.values()].filter((o) => o.senderPhone === user.phone && o.status !== "cancelled").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const cents = amount !== null && (!currency || currency === "EUR") ? Math.round(amount * 100) : null;
    const matched = cents === null ? undefined : mine.find((o) => payableAmounts(o).includes(cents));
    // Only the payment provider can say an order is paid. Ask it; the photo changes nothing by itself.
    if (matched?.status === "awaiting_payment") {
      await (deps.verifyPayment ?? verifyWithProvider)(matched).catch((e) => console.warn("[image] provider check failed:", (e as Error).message));
    }
    const shown = matched ?? mine[0];
    const statusLine = matched
      ? ka.imageReceiptMatched(formatEur(matched.quote.totalCents), statusKa[matched.status])
      : shown ? ka.imageReceiptOther(statusKa[shown.status]) : ka.imageReceiptNone;
    const notArrived = shown?.status === "awaiting_payment" && canHuman;
    return {
      reply: { text: ka.imageReceipt(found, statusLine) + (notArrived ? `\n${ka.imageReceiptNotArrived}` : ""), ...(human.length ? { buttons: human } : {}) },
      summary: ka.sumReceipt(found, shown ? statusKa[shown.status] : null),
    };
  }

  if (r.kind === "bank_details") {
    const name = cleanName(r.recipient_name);
    const iban = r.iban ? validIban(r.iban) : null;
    if (!name && !r.iban) return null;
    const ibanLine = r.iban ? (iban ? ka.imageIban(maskIban(iban)) : ka.imageIbanUnclear) : null;
    const summary = ka.sumBank(name, iban ? maskIban(iban) : null);
    if (name) {
      return {
        reply: {
          text: [ka.imageNameConfirm(name), ...(ibanLine ? ["", ibanLine] : [])].join("\n"),
          buttons: [{ id: "btn_name_yes", title: "კი" }, { id: "btn_name_no", title: "არა" }],
        },
        summary,
        pendingName: name,
      };
    }
    return { reply: { text: ibanLine! }, summary };
  }

  return { reply: { text: ka.imageOther, ...(human.length ? { buttons: human } : {}) }, summary: ka.sumOther };
}

/** Amounts a receipt for this order could show: the quoted total, the amount sent, or the total with the card fee. */
function payableAmounts(o: Order): number[] {
  const q = o.quote;
  const extra = o.cardExtraCents ?? Math.round((q.amountCents * config.cardExtraPercent) / 100);
  return [q.totalCents, q.amountCents, q.totalCents + extra];
}
