import { store } from "../state.js";
import { bus } from "../channels/bus.js";
import { config } from "../config.js";
import { ka } from "../copy.js";
import { fromCents } from "../domain/money.js";
import { Order } from "../domain/order.js";
import { quality } from "../support/metrics.js";
import { issuePayLink, msg } from "./service.js";

/**
 * When a payment fails, the customer gets the reason and a payment link in WhatsApp straight away,
 * instead of having to send a screenshot. The reason comes from the payment provider's own error code,
 * the wording from copy.ts. Nothing here changes an order's status.
 */
export type FailureCategory = "insufficient_funds" | "card_declined" | "expired_card" | "incorrect_details" | "authentication_failed" | "limit_exceeded" | "technical" | "unknown";

const NOTICE_GAP_MS = 10 * 60_000;
const NOTICE_MAX = 3;

/** Maps Stripe's `last_payment_error` (code + decline_code) to one of our explained reasons. */
export function failureCategory(err: { code?: string | null; decline_code?: string | null } | null | undefined): FailureCategory {
  const code = err?.code ?? "";
  const decline = err?.decline_code ?? "";
  if (decline === "insufficient_funds") return "insufficient_funds";
  if (code === "expired_card" || decline === "expired_card") return "expired_card";
  if (/^(incorrect_|invalid_)(number|cvc|expiry_month|expiry_year|zip)$/.test(code) || /^(incorrect_|invalid_)(number|cvc|expiry_month|expiry_year|pin)$/.test(decline)) return "incorrect_details";
  if (code === "payment_intent_authentication_failure" || decline === "authentication_required") return "authentication_failed";
  if (["card_velocity_exceeded", "withdrawal_count_limit_exceeded"].includes(decline) || code === "amount_too_large") return "limit_exceeded";
  if (code === "processing_error" || ["processing_error", "try_again_later", "issuer_not_available", "reenter_transaction"].includes(decline)) return "technical";
  if (code === "card_declined") return "card_declined";
  return "unknown";
}

/** The simulated card form (no Stripe keys) fails with these messages; same reasons, same notice. */
export function simulatedFailure(message: string): FailureCategory | null {
  if (message === msg.declined) return "card_declined";
  if (message === msg.insufficient) return "insufficient_funds";
  if (message === msg.cardExpired) return "expired_card";
  if (message === msg.threeDsFailed) return "authentication_failed";
  return null;
}

/**
 * Tells the sender why the payment failed and gives them a link to try again.
 * At most one notice per order every 10 minutes and three in total, so retries on the page don't flood the chat.
 * The link they already have keeps working: a new one is made only when it has expired.
 */
export async function notifyPaymentFailed(order: Order, category: FailureCategory, now = Date.now()): Promise<boolean> {
  if (order.status !== "awaiting_payment") return false;
  const last = order.failureNotice;
  if (last && (last.count >= NOTICE_MAX || now - Date.parse(last.at) < NOTICE_GAP_MS)) return false;
  order.failureNotice = { at: new Date(now).toISOString(), count: (last?.count ?? 0) + 1 };
  const linkValid = order.payToken && order.payLinkExpiresAt && Date.parse(order.payLinkExpiresAt) > now + 60_000;
  const url = linkValid ? `${config.publicUrl}/pay/${order.payToken}` : issuePayLink(order, new Date(now));
  store.save();
  quality.track(`payment_failed:${category}`);
  const [explain, next] = category === "unknown" ? ka.paymentFailedUnknown : (ka.imageError[category] ?? ka.paymentFailedUnknown);
  const text = ka.paymentFailed(explain, next, Boolean(config.whatsapp.operatorPhone));
  const user = store.user(order.senderPhone);
  user.history.push({ role: "assistant", text });
  await bus.send({ to: order.senderPhone, text, link: { url, label: `გადახდა €${fromCents(order.quote.totalCents).toFixed(2)}` } });
  store.save();
  return true;
}
