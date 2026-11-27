import { describe, expect, it } from "vitest";
import { Ledger } from "../src/domain/ledger.js";
import { canTransition } from "../src/domain/order.js";
import { parsePayoutDetails } from "../src/partners/exchange.js";

describe("ledger", () => {
  it("stays balanced through a full transfer and leaves only the fee as revenue", () => {
    const l = new Ledger();
    l.post("o1", "card", "card_clearing", "customer_liability", 30000);
    l.post("o1", "fee", "card_clearing", "fee_revenue", 300);
    l.post("o1", "chain", "eurc_in_transit", "card_clearing", 30000);
    l.post("o1", "payout", "customer_liability", "eurc_in_transit", 30000);
    expect(l.isBalanced()).toBe(true);
    const b = l.balances("o1");
    expect(b.customer_liability).toBe(0);
    expect(b.eurc_in_transit).toBe(0);
    expect(b.fee_revenue).toBe(-300); // credit balance = revenue
    expect(b.card_clearing).toBe(300); // fee still sitting with the on-ramp until settlement
  });
});

describe("order states", () => {
  it("allows only forward steps", () => {
    expect(canTransition("awaiting_payment", "paid")).toBe(true);
    expect(canTransition("paid", "confirmed")).toBe(false);
    expect(canTransition("confirmed", "refunded")).toBe(false);
    expect(canTransition("exchanged", "waiting_for_recipient_details")).toBe(true);
  });
});

describe("recipient card / IBAN", () => {
  it("accepts a valid card and masks it", () => {
    expect(parsePayoutDetails("4242 4242 4242 4242")).toEqual({ kind: "card", masked: "•••• 4242", bank: "BOG/TBC card" });
  });
  it("rejects a card that fails the Luhn check", () => {
    expect(parsePayoutDetails("4242 4242 4242 4241")).toBeNull();
  });
  it("accepts a Georgian IBAN and detects TBC", () => {
    expect(parsePayoutDetails("GE29 TB12 3456 7890 1234 56")?.bank).toBe("TBC");
  });
});
