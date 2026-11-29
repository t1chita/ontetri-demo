import { beforeEach, afterEach, describe, expect, it } from "vitest";
import request from "./request.js";
import { app } from "../src/server.js";
import { config } from "../src/config.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { buildQuote } from "../src/domain/fees.js";
import { Order } from "../src/domain/order.js";
import { failureCategory, notifyPaymentFailed } from "../src/payments/failures.js";
import { failedIntent, _setStripeClient } from "../src/payments/stripe.js";
import { issuePayLink } from "../src/payments/service.js";
import { quality } from "../src/support/metrics.js";
import { ka } from "../src/copy.js";

const NANA = "+393331234567";
const to = (phone: string) => bus.lines.filter((l) => l.direction === "out" && l.to === phone);
const quote = () => buildQuote({ amountCents: 20000, payoutCurrency: "EUR", eurGel: 3.1, rateSource: "test", policy: { percent: 1, minCents: 100 }, ttlMinutes: 10 });
function unpaid(): Order {
  const order: Order = { id: "ord_1", senderPhone: NANA, recipientId: "rcp_x", status: "awaiting_payment", createdAt: new Date().toISOString(), events: [], quote: quote() };
  store.orders.set(order.id, order);
  return order;
}

beforeEach(() => { store.reset(); bus.clear(); quality.reset(); });
afterEach(() => { _setStripeClient(null); });

describe("why a payment failed", () => {
  it("reads the reason from the payment provider's codes", () => {
    expect(failureCategory({ code: "card_declined", decline_code: "insufficient_funds" })).toBe("insufficient_funds");
    expect(failureCategory({ code: "expired_card" })).toBe("expired_card");
    expect(failureCategory({ code: "incorrect_cvc" })).toBe("incorrect_details");
    expect(failureCategory({ code: "payment_intent_authentication_failure" })).toBe("authentication_failed");
    expect(failureCategory({ code: "card_declined", decline_code: "card_velocity_exceeded" })).toBe("limit_exceeded");
    expect(failureCategory({ code: "processing_error" })).toBe("technical");
    expect(failureCategory({ code: "card_declined", decline_code: "generic_decline" })).toBe("card_declined");
    expect(failureCategory({ code: "something_new" })).toBe("unknown");
    expect(failureCategory(null)).toBe("unknown");
  });
});

describe("telling the sender about a failed payment", () => {
  it("sends the reason and the next step with the link they already have, and leaves the order unpaid", async () => {
    const order = unpaid();
    const url = issuePayLink(order);
    expect(await notifyPaymentFailed(order, "insufficient_funds")).toBe(true);
    const [explain, next] = ka.imageError["insufficient_funds"]!;
    const sent = to(NANA);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toContain(explain);
    expect(sent[0]!.text).toContain(next);
    expect(sent[0]!.link!.url).toBe(url);
    expect(order.status).toBe("awaiting_payment");
  });
  it("makes a new link when the old one has expired", async () => {
    const order = unpaid();
    const old = issuePayLink(order, new Date(Date.now() - (config.payLinkTtlMinutes + 5) * 60_000));
    await notifyPaymentFailed(order, "card_declined");
    expect(to(NANA)[0]!.link!.url).not.toBe(old);
    expect(Date.parse(order.payLinkExpiresAt!)).toBeGreaterThan(Date.now());
  });
  it("sends at most one notice every 10 minutes and three per transfer", async () => {
    const order = unpaid();
    const t0 = Date.now();
    expect(await notifyPaymentFailed(order, "card_declined", t0)).toBe(true);
    expect(await notifyPaymentFailed(order, "card_declined", t0 + 9 * 60_000)).toBe(false);
    expect(await notifyPaymentFailed(order, "card_declined", t0 + 11 * 60_000)).toBe(true);
    expect(await notifyPaymentFailed(order, "card_declined", t0 + 22 * 60_000)).toBe(true);
    expect(await notifyPaymentFailed(order, "card_declined", t0 + 60 * 60_000)).toBe(false);
    expect(to(NANA)).toHaveLength(3);
  });
  it("says nothing about a transfer that is already paid", async () => {
    const order = unpaid();
    order.status = "paid";
    expect(await notifyPaymentFailed(order, "card_declined")).toBe(false);
    expect(to(NANA)).toHaveLength(0);
  });
  it("does not describe an unknown reason as a screenshot", async () => {
    await notifyPaymentFailed(unpaid(), "unknown");
    expect(to(NANA)[0]!.text).toContain(ka.paymentFailedUnknown[0]);
    expect(to(NANA)[0]!.text).not.toContain("ეკრანზე");
  });
});

describe("a failed payment reported by Stripe", () => {
  const stripeWith = (pi: object) => _setStripeClient({ paymentIntents: { retrieve: async () => pi } });
  const failedPi = { id: "pi_1", status: "requires_payment_method", metadata: { orderId: "ord_1" }, last_payment_error: { code: "card_declined", decline_code: "insufficient_funds" } };
  it("is accepted only for the transfer's own current payment that is still unpaid", async () => {
    const order = unpaid();
    order.stripePaymentIntentId = "pi_1";
    stripeWith(failedPi);
    expect((await failedIntent("pi_1"))?.error.decline_code).toBe("insufficient_funds");
    stripeWith({ ...failedPi, id: "pi_other" });
    expect(await failedIntent("pi_other")).toBeNull();
    stripeWith({ ...failedPi, status: "succeeded" });
    expect(await failedIntent("pi_1")).toBeNull();
    stripeWith({ ...failedPi, metadata: { orderId: "ord_missing" } });
    expect(await failedIntent("pi_1")).toBeNull();
    order.status = "paid";
    stripeWith(failedPi);
    expect(await failedIntent("pi_1")).toBeNull();
  });
});

describe("a declined card on the simulated pay page", () => {
  it("also sends the WhatsApp notice", async () => {
    const order = unpaid();
    store.user(NANA).kycVerified = true;
    const token = issuePayLink(order).split("/pay/")[1]!;
    const res = await request(app).post(`/api/pay/${token}/card`, { number: "4000000000009995", exp: "12/40", cvc: "123" });
    expect(res.status).toBe(402);
    await new Promise((r) => setTimeout(r, 20));
    expect(to(NANA)).toHaveLength(1);
    expect(to(NANA)[0]!.text).toContain(ka.imageError["insufficient_funds"]![0]);
    expect(order.status).toBe("awaiting_payment");
  });
  it("stays quiet when the card details were simply mistyped", async () => {
    const order = unpaid();
    store.user(NANA).kycVerified = true;
    const token = issuePayLink(order).split("/pay/")[1]!;
    const res = await request(app).post(`/api/pay/${token}/card`, { number: "4242424242424242", exp: "12/40", cvc: "1" });
    expect(res.status).toBe(400);
    await new Promise((r) => setTimeout(r, 20));
    expect(to(NANA)).toHaveLength(0);
  });
});
