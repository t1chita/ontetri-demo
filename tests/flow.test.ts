import { beforeEach, describe, expect, it, vi } from "vitest";

// Pin the EUR->GEL rate so the quote amounts don't depend on the live NBG API.
vi.mock("../src/rates/nbg.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/rates/nbg.js")>()),
  getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "NBG rate (test)", live: false })),
}));
import request from "./request.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { app } from "../src/server.js";

const NANA = "+393331234567";
const ANA = "+995599123456";
const lastTo = (phone: string) => bus.lines.filter((l) => l.to === phone && l.direction === "out").at(-1)!;
const settle = () => new Promise((r) => setTimeout(r, 50));

describe("end-to-end transfer (simulator, rules, simulated Solana)", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("goes from chat to card payment to payout to recipient confirmation", async () => {
    await handleIncoming(NANA, "გამარჯობა", "ნანა");
    expect(lastTo(NANA).text).toContain("OnTetri");

    await handleIncoming(NANA, "300 ევრო ანას");
    expect(lastTo(NANA).text).toContain("ტელეფონის ნომერი");

    await handleIncoming(NANA, "599 12 34 56");
    // Ana gets an invite to add her own card; Nana is asked about currency.
    expect(lastTo(ANA).link?.url).toMatch(/\/r\/[0-9a-f]+$/);
    expect(lastTo(NANA).list?.rows.map((r) => r.id)).toEqual(["btn_gel", "btn_eur"]);

    await handleIncoming(NANA, "btn_gel");
    const quote = lastTo(NANA);
    expect(quote.text).toContain("€304.50");
    expect(quote.text).toContain("930.00 ₾");

    await handleIncoming(NANA, "btn_confirm");
    const payUrl = lastTo(NANA).link!.url;
    const payToken = payUrl.split("/").pop()!;
    expect(payToken.length).toBeGreaterThanOrEqual(32); // long one-time token, not the order id
    const orderId = [...store.orders.values()].find((o) => o.payToken === payToken)!.id;
    expect(payUrl).not.toContain(orderId);

    const api = request(app);
    const card = (number: string) => ({ number, exp: "12/30", cvc: "123", save: true });
    expect((await api.post(`/api/pay/${payToken}/card`, card("4242424242424242"))).status).toBe(403); // ID first
    expect((await api.post(`/api/pay/${payToken}/kyc`, { fullName: "ნანა ბერიძე", hasPhoto: true })).status).toBe(200);
    expect((await api.post(`/api/pay/${payToken}/card`, card("4000000000000002"))).status).toBe(402); // declined
    expect((await api.post(`/api/pay/${payToken}/card`, card("4242424242424242"))).status).toBe(200);
    await settle();

    // Ana hasn't added a card yet, so the money waits.
    expect(store.orders.get(orderId)!.status).toBe("waiting_for_recipient_details");

    const token = lastTo(ANA).link!.url.split("/").pop()!;
    expect((await api.post(`/api/recipients/${token}`, { details: "4242 4242 4242 4242" })).status).toBe(200);
    await settle();
    expect(store.orders.get(orderId)!.status).toBe("paid_out");
    expect(lastTo(ANA).buttons?.[0].id).toBe("btn_received");

    await handleIncoming(ANA, "btn_received");
    expect(store.orders.get(orderId)!.status).toBe("confirmed");
    expect(lastTo(NANA).text).toContain("დაადასტურა");
    expect(store.ledger.isBalanced()).toBe(true);
    // €4.50 fee (1.5%) + €3 card extra (+1%): this test pays by card.
    expect(store.ledger.balance("fee_revenue")).toBe(-750);

    // Repeat in one message uses the saved recipient and currency.
    await handleIncoming(NANA, "იგივე");
    expect(lastTo(NANA).text).toContain("930.00 ₾");
  });

  it("asks only for what's missing and supports cancel", async () => {
    await handleIncoming(NANA, "ფულის გაგზავნა მინდა", "ნანა");
    await handleIncoming(NANA, "59 - Georgia");
    expect(lastTo(NANA).text).toContain("რამდენის გაგზავნა");
    await handleIncoming(NANA, "არა, გააუქმე");
    expect(lastTo(NANA).text).toContain("გავაუქმე");
  });
});
