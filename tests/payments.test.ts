import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/rates/nbg.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/rates/nbg.js")>()),
  getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "NBG rate (test)", live: false })),
}));
import request from "./request.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { app } from "../src/server.js";
import { stripeConfig } from "../src/config.js";
import { checkExpiry, luhnOk } from "../src/payments/service.js";
import { _setStripeClient, settleIntent } from "../src/payments/stripe.js";
import { cardTotalCents } from "../src/domain/fees.js";

const NANA = "+393331234567";
const lastTo = (phone: string) => bus.lines.filter((l) => l.to === phone && l.direction === "out").at(-1)!;
const api = request(app);
const card = (number: string, extra: object = {}) => ({ number, exp: "12/30", cvc: "123", save: true, ...extra });

/** Chats up to a payment link and returns its token. */
async function orderLink(text = "300 ევრო ანას") {
  await handleIncoming(NANA, text);
  await handleIncoming(NANA, "599 12 34 56");
  await handleIncoming(NANA, "btn_gel");
  await handleIncoming(NANA, "btn_confirm");
  const url = lastTo(NANA).link!.url;
  return { url, token: url.split("/").pop()!, text: lastTo(NANA).text };
}
const orderOf = (token: string) => [...store.orders.values()].find((o) => o.payToken === token)!;

describe("payment links", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("use a long random token and stop working after the link window", async () => {
    const { token } = await orderLink();
    expect(token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    orderOf(token).payLinkExpiresAt = new Date(Date.now() - 1000).toISOString();
    const r = await api.post(`/api/pay/${token}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true });
    expect(r.status).toBe(410);
    expect(r.body.error).toContain("ბმულს ვადა გაუვიდა");
    expect((await api.post(`/api/pay/not-a-real-token/kyc`, {})).status).toBe(404);
  });

  it("refreshes an expired rate lock and keeps the amount", async () => {
    const { token } = await orderLink();
    await api.post(`/api/pay/${token}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true });
    const o = orderOf(token);
    o.quote.expiresAt = new Date(Date.now() - 1000).toISOString();
    const blocked = await api.post(`/api/pay/${token}/card`, card("4242424242424242"));
    expect(blocked.status).toBe(410);
    expect(blocked.body.error).toContain("კურსი განახლდა");
    const r = await api.post(`/api/pay/${token}/requote`, {});
    expect(r.status).toBe(200);
    expect(r.body.refreshed).toBe(true);
    expect(r.body.quote.amountCents).toBe(30000);
    expect(Date.parse(r.body.quote.expiresAt)).toBeGreaterThan(Date.now());
    expect((await api.post(`/api/pay/${token}/card`, card("4242424242424242"))).status).toBe(200);
  });

  it("explains card problems in Georgian", async () => {
    const { token } = await orderLink();
    await api.post(`/api/pay/${token}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true });
    const err = async (body: object) => (await api.post(`/api/pay/${token}/card`, body)).body.error as string;
    expect(await err(card("4242424242424241"))).toContain("ბარათის ნომერი არასწორია");
    expect(await err(card("4242424242424242", { exp: "01/20" }))).toContain("ვადა გასულია");
    expect(await err(card("4242424242424242", { cvc: "1" }))).toContain("CVC");
    expect(await err(card("4000000000009995"))).toContain("საკმარისი თანხა");
  });

  it("asks for 3-D Secure on the test card and only pays with the right code", async () => {
    const { token } = await orderLink();
    await api.post(`/api/pay/${token}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true });
    const r = await api.post(`/api/pay/${token}/card`, card("4000002760003184"));
    expect(r.body.status).toBe("requires_action");
    expect(orderOf(token).status).toBe("awaiting_payment");
    const wrong = await api.post(`/api/pay/${token}/3ds`, { challengeId: r.body.challengeId, code: "000000" });
    expect(wrong.status).toBe(402);
    const r2 = await api.post(`/api/pay/${token}/card`, card("4000002760003184"));
    const ok = await api.post(`/api/pay/${token}/3ds`, { challengeId: r2.body.challengeId, code: "123456" });
    expect(ok.status).toBe(200);
    expect(orderOf(token).status).not.toBe("awaiting_payment");
  });

  it("lets a returning sender repeat with one tap: no ID step, saved card", async () => {
    const first = await orderLink();
    await api.post(`/api/pay/${first.token}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true });
    await api.post(`/api/pay/${first.token}/card`, card("4242424242424242"));

    await handleIncoming(NANA, "იგივე");
    await handleIncoming(NANA, "btn_confirm");
    const second = lastTo(NANA);
    expect(second.text).toContain("ერთი შეხებით");
    expect(second.text).toContain("•••• 4242");
    const token = second.link!.url.split("/").pop()!;
    expect(token).not.toBe(first.token);
    const r = await api.post(`/api/pay/${token}/saved`, {});
    expect(r.status).toBe(200);
    expect(r.body.kycVerified).toBe(true);
    expect(orderOf(token).status).not.toBe("awaiting_payment");
  });
});

describe("card checks", () => {
  it("validates card numbers and expiry dates", () => {
    expect(luhnOk("4242424242424242")).toBe(true);
    expect(luhnOk("4242424242424241")).toBe(false);
    const now = new Date("2026-11-28T12:00:00Z");
    expect(checkExpiry("11/26", now)).toBe("ok"); // valid through the end of the month
    expect(checkExpiry("10/26", now)).toBe("expired");
    expect(checkExpiry("13/28", now)).toBe("invalid");
  });
});

describe("Stripe (mocked)", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("refuses live keys", () => {
    expect(() => stripeConfig({ STRIPE_PUBLISHABLE_KEY: "pk_live_x", STRIPE_SECRET_KEY: "sk_live_x" })).toThrow(/TEST keys/);
    expect(stripeConfig({ STRIPE_PUBLISHABLE_KEY: "pk_test_x", STRIPE_SECRET_KEY: "sk_test_x" }).enabled).toBe(true);
    expect(stripeConfig({}).enabled).toBe(false);
  });

  it("marks an order paid only when Stripe confirms the exact amount in euros", async () => {
    const { token } = await orderLink();
    const o = orderOf(token);
    const pi = (over: object) => ({
      id: "pi_test", status: "succeeded", currency: "eur", amount: cardTotalCents(o.quote, 1), metadata: { orderId: o.id },
      payment_method: { card: { last4: "4242", wallet: null } }, ...over,
    });
    const retrieve = vi.fn();
    _setStripeClient({ paymentIntents: { retrieve } });

    retrieve.mockResolvedValueOnce(pi({ amount: 100 })); // wrong amount
    expect((await settleIntent("pi_test")).paid).toBe(false);
    retrieve.mockResolvedValueOnce(pi({ amount: o.quote.totalCents })); // card paid only the bank-transfer price
    expect((await settleIntent("pi_test")).paid).toBe(false);
    retrieve.mockResolvedValueOnce(pi({ status: "processing" }));
    expect((await settleIntent("pi_test")).paid).toBe(false);
    expect(o.status).toBe("awaiting_payment");

    retrieve.mockResolvedValueOnce(pi({}));
    expect((await settleIntent("pi_test")).paid).toBe(true);
    expect(o.events.at(-1)!.note).toContain("Stripe test payment, card •••• 4242");
    expect(store.user(NANA).savedCard).toBe("•••• 4242");

    // Webhook and return page both arriving is fine: the second call changes nothing.
    retrieve.mockResolvedValueOnce(pi({}));
    const before = o.events.length;
    await settleIntent("pi_test");
    expect(o.events.length).toBe(before);
  });
});

describe("chat fixes from real testing", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("renames a saved recipient when the sender gives a new name for the same phone", async () => {
    await orderLink("300 ევრო გოჩას");
    await handleIncoming(NANA, "150 ევრო ხატია უზარაშვილს");
    await handleIncoming(NANA, "599 12 34 56");
    const r = store.recipientsOf(NANA);
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe("ხატია უზარაშვილი");
  });

  it("re-sends the payment link on request with a fresh token", async () => {
    const { token } = await orderLink();
    await handleIncoming(NANA, "შეგიძლია თავიდან გამომიგზავნო ლინკი?");
    const again = lastTo(NANA);
    expect(again.text).toContain("ახალი ბმული");
    const newToken = again.link!.url.split("/").pop()!;
    expect(newToken).not.toBe(token);
    expect([...store.orders.values()].find((o) => o.payToken === newToken)).toBeTruthy();
  });
});

describe("public quote API", () => {
  it("prices euros and exact lari, with CORS for the website", async () => {
    const port = 0;
    const server = app.listen(port);
    const { port: p } = server.address() as import("node:net").AddressInfo;
    try {
      const r = await fetch(`http://127.0.0.1:${p}/api/public/quote?amount=300`);
      expect(r.headers.get("access-control-allow-origin")).toBe("*");
      const q = await r.json();
      expect(q).toMatchObject({ sendEur: 300, feeEur: 4.5, totalEur: 304.5, receive: 930, receiveCurrency: "GEL", withinLimits: true });
      const g = await (await fetch(`http://127.0.0.1:${p}/api/public/quote?amount=1550&currency=GEL`)).json();
      expect(g).toMatchObject({ sendEur: 500, receive: 1550 });
      expect((await fetch(`http://127.0.0.1:${p}/api/public/quote?amount=-1`)).status).toBe(400);
    } finally {
      server.close();
    }
  });
});

describe("Tink pay by bank (mocked)", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("marks the order paid only after Tink reports the transfer as executed", async () => {
    const { settleTink } = await import("../src/payments/tink.js");
    const { token } = await orderLink();
    const o = orderOf(token);
    o.tinkPaymentRequestId = "pr_test";
    const realFetch = globalThis.fetch;
    let status = "CREATED";
    globalThis.fetch = (async (url: string) =>
      new Response(JSON.stringify(String(url).includes("oauth") ? { access_token: "t" } : { paymentRequestCreatedTransfers: [{ status }] }))) as typeof fetch;
    try {
      expect((await settleTink("pr_test")).paid).toBe(false);
      expect(o.status).toBe("awaiting_payment");
      status = "EXECUTED";
      expect((await settleTink("pr_test")).paid).toBe(true);
      expect(o.events.at(-1)!.note).toContain("Tink pay by bank");
      expect((await settleTink("unknown")).order).toBeNull();
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("card extra fee", () => {
  it("adds 1% for card on top of the bank-transfer price", async () => {
    const { buildQuote, cardExtraCents, cardTotalCents: total } = await import("../src/domain/fees.js");
    const q = buildQuote({ amountCents: 30000, payoutCurrency: "GEL", eurGel: 2.8406, rateSource: "NBG", policy: { percent: 1, minCents: 100 }, ttlMinutes: 10 });
    expect(q.totalCents).toBe(30300); // bank transfer
    expect(cardExtraCents(q, 1)).toBe(300);
    expect(total(q, 1)).toBe(30600); // card
    expect(total(q, 0)).toBe(30300);
  });
});
