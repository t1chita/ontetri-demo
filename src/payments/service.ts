import crypto from "node:crypto";
import { config } from "../config.js";
import { store } from "../state.js";
import { bus } from "../channels/bus.js";
import { buildQuote, cardExtraCents, isQuoteExpired } from "../domain/fees.js";
import { toCents } from "../domain/money.js";
import { Order, transition } from "../domain/order.js";
import { getEurGel } from "../rates/nbg.js";
import { runAfterPayment } from "../pipeline.js";

/** Payment errors carry an HTTP status and a Georgian message for the pay page. */
export class PayError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const msg = {
  notFound: "ბმული ვერ მოიძებნა. დაბრუნდით WhatsApp-ში და მოგვწერეთ „იგივე“.",
  linkExpired: "ბმულს ვადა გაუვიდა. დაბრუნდით WhatsApp-ში და მოგვწერეთ „იგივე“ — ახალ ბმულს გამოგიგზავნით.",
  alreadyPaid: "ეს გადარიცხვა უკვე გადახდილია.",
  closed: "ეს გადარიცხვა დახურულია.",
  kycFirst: "ჯერ პირადობა დაადასტურეთ.",
  kycName: "მიუთითეთ სახელი და გვარი, როგორც პასპორტშია.",
  kycPhoto: "დაამატეთ პასპორტის ფოტო.",
  quoteExpired: "კურსი განახლდა — გადახედეთ ახალ ფასს და სცადეთ თავიდან.",
  overLimit: "ახალი კურსით თანხა ლიმიტს სცდება. დაბრუნდით WhatsApp-ში და მიუთითეთ სხვა თანხა.",
  cardNumber: "ბარათის ნომერი არასწორია. შეამოწმეთ ციფრები.",
  cardExpiry: "ვადა არასწორია. ჩაწერეთ თვე/წელი, მაგ.: 12/28.",
  cardExpired: "ბარათის ვადა გასულია. სცადეთ სხვა ბარათი.",
  cardCvc: "CVC არასწორია — ის ბარათის უკანა მხარეს არის.",
  declined: "ბანკმა ბარათი უარყო. სცადეთ სხვა ბარათი.",
  insufficient: "ბარათზე საკმარისი თანხა არ არის. სცადეთ სხვა ბარათი.",
  threeDsFailed: "ბანკმა გადახდა არ დაადასტურა. სცადეთ თავიდან.",
  noSavedCard: "შენახული ბარათი ვერ მოიძებნა. გადაიხადეთ ბარათით.",
  notVerified: "გადახდა ჯერ არ დადასტურებულა. თუ თანხა ჩამოგეჭრათ, ცოტა ხანში განახლდება.",
};

export const newPayToken = () => crypto.randomBytes(24).toString("base64url");

/** Sets a fresh one-time link token on an order. */
export function issuePayLink(order: Order, now = new Date()) {
  order.payToken = newPayToken();
  order.payLinkExpiresAt = new Date(now.getTime() + config.payLinkTtlMinutes * 60_000).toISOString();
  return `${config.publicUrl}/pay/${order.payToken}`;
}

/** Finds the order behind a pay link. Throws a PayError when the link is unknown or expired (unpaid orders only). */
export function orderByToken(token: string): Order {
  const order = token ? [...store.orders.values()].find((o) => o.payToken === token) : undefined;
  if (!order) throw new PayError(404, msg.notFound);
  if (order.status === "awaiting_payment" && order.payLinkExpiresAt && Date.now() > Date.parse(order.payLinkExpiresAt)) {
    throw new PayError(410, msg.linkExpired);
  }
  return order;
}

/** Checks an order can be paid now: unpaid, ID-checked, quote still locked. */
export function assertPayable(order: Order) {
  if (order.status !== "awaiting_payment") throw new PayError(409, order.status === "cancelled" ? msg.closed : msg.alreadyPaid);
  if (!store.user(order.senderPhone).kycVerified) throw new PayError(403, msg.kycFirst);
  if (isQuoteExpired(order.quote)) throw new PayError(410, msg.quoteExpired);
}

/** Simulated ID check: any full name plus a photo passes. Real version: the partner's KYC SDK. */
export function verifyKyc(order: Order, fullName: unknown, hasPhoto: unknown) {
  if (!fullName || String(fullName).trim().split(/\s+/).length < 2) throw new PayError(400, msg.kycName);
  if (!hasPhoto) throw new PayError(400, msg.kycPhoto);
  const u = store.user(order.senderPhone);
  u.kycVerified = true;
  u.name = u.name || String(fullName).trim().split(/\s+/)[0];
  store.save();
}

/**
 * Refreshes an expired rate lock at today's NBG rate, keeping what the sender asked for
 * (the euro amount, or the exact lari amount). Limits are checked again.
 */
export async function requote(order: Order): Promise<boolean> {
  if (order.status !== "awaiting_payment") throw new PayError(409, msg.alreadyPaid);
  if (!isQuoteExpired(order.quote)) return false;
  const q = order.quote;
  const rate = await getEurGel();
  const fresh = buildQuote({
    ...(q.fixedPayout ? { targetGelCents: q.payoutCents } : { amountCents: q.amountCents }),
    payoutCurrency: q.payoutCurrency,
    eurGel: rate.eurGel,
    rateSource: rate.source,
    policy: { percent: config.feePercent, minCents: toCents(config.feeMinEur) },
    ttlMinutes: config.quoteTtlMinutes,
  });
  if (fresh.amountCents > config.maxTransferEur * 100 || fresh.amountCents < config.minTransferEur * 100) {
    throw new PayError(422, msg.overLimit);
  }
  order.quote = fresh;
  order.stripePaymentIntentId = undefined; // the amount may have changed: a new intent is needed
  store.save();
  bus.orderChanged(order.id);
  return true;
}

/** The one place an order becomes paid. Idempotent: a second call (webhook + return page) does nothing. */
export function markPaid(order: Order, note: string, cardExtra = 0): boolean {
  if (order.status !== "awaiting_payment") return false;
  if (cardExtra > 0) order.cardExtraCents = cardExtra;
  transition(order, "paid", note);
  console.log(`[payment] ${order.id} paid: ${note}`);
  store.save();
  bus.orderChanged(order.id);
  runAfterPayment(order.id).catch((e) => console.error("pipeline failed:", e));
  return true;
}

// ---------- Simulated card payments (no Stripe keys) ----------
// Test cards mirror Stripe's: 4242… pays, 4000 0027 6000 3184 asks for 3-D Secure,
// 4000…0002 is declined, 4000…9995 has insufficient funds, 4000…0069 is expired.

const pending3ds = new Map<string, { orderId: string; last4: string; save: boolean }>();

export const luhnOk = (digits: string) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return digits.length >= 12 && sum % 10 === 0;
};

export function checkExpiry(exp: string, now = new Date()): "ok" | "invalid" | "expired" {
  const m = exp.replace(/\s/g, "").match(/^(\d{2})\/?(\d{2})$/);
  if (!m) return "invalid";
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return "invalid";
  // Valid through the last day of the month.
  return new Date(year, month, 1) <= now ? "expired" : "ok";
}

export type CardResult = { status: "succeeded" } | { status: "requires_action"; challengeId: string };

export function payWithTestCard(order: Order, body: { number?: string; exp?: string; cvc?: string; save?: boolean }): CardResult {
  assertPayable(order);
  const number = String(body.number ?? "").replace(/\D/g, "");
  if (!luhnOk(number) || ![15, 16].includes(number.length)) throw new PayError(400, msg.cardNumber);
  const exp = checkExpiry(String(body.exp ?? ""));
  if (exp === "invalid") throw new PayError(400, msg.cardExpiry);
  if (exp === "expired" || number === "4000000000000069") throw new PayError(402, msg.cardExpired);
  const cvcLen = number.startsWith("34") || number.startsWith("37") ? 4 : 3;
  if (!new RegExp(`^\\d{${cvcLen}}$`).test(String(body.cvc ?? ""))) throw new PayError(400, msg.cardCvc);
  if (number === "4000000000000002") throw new PayError(402, msg.declined);
  if (number === "4000000000009995") throw new PayError(402, msg.insufficient);
  const last4 = number.slice(-4);
  if (number === "4000002760003184") {
    const challengeId = crypto.randomBytes(12).toString("hex");
    pending3ds.set(challengeId, { orderId: order.id, last4, save: body.save !== false });
    return { status: "requires_action", challengeId };
  }
  finishTestCard(order, last4, body.save !== false);
  return { status: "succeeded" };
}

/** Simulated bank confirmation. Test code: 123456 approves; anything else fails. */
export function confirmTest3ds(order: Order, challengeId: string, code: string) {
  const c = pending3ds.get(challengeId);
  if (!c || c.orderId !== order.id) throw new PayError(400, msg.threeDsFailed);
  pending3ds.delete(challengeId);
  if (String(code).trim() !== "123456") throw new PayError(402, msg.threeDsFailed);
  assertPayable(order);
  finishTestCard(order, c.last4, c.save);
}

export function payWithSavedTestCard(order: Order) {
  assertPayable(order);
  const u = store.user(order.senderPhone);
  if (!u.savedCard) throw new PayError(400, msg.noSavedCard);
  markPaid(order, `Card payment ${u.savedCard}, saved card (test mode)`, cardExtraCents(order.quote, config.cardExtraPercent));
}

function finishTestCard(order: Order, last4: string, save: boolean) {
  const u = store.user(order.senderPhone);
  if (save) u.savedCard = `•••• ${last4}`;
  markPaid(order, `Card payment •••• ${last4} (test mode)`, cardExtraCents(order.quote, config.cardExtraPercent));
}
