import { describe, expect, it } from "vitest";
import { buildQuote, calcFee, eurCentsForGel, isQuoteExpired } from "../src/domain/fees.js";

const policy = { percent: 1, minCents: 100 };

describe("fees", () => {
  it("charges 1% with a €1 minimum", () => {
    expect(calcFee(30000, policy)).toBe(300); // €300 -> €3
    expect(calcFee(5000, policy)).toBe(100); // €50 -> min €1
    expect(calcFee(33333, policy)).toBe(333);
  });

  it("converts at the NBG rate with no margin and adds the fee on top", () => {
    const q = buildQuote({ amountCents: 30000, payoutCurrency: "GEL", eurGel: 3.1, rateSource: "test", policy, ttlMinutes: 10 });
    expect(q.totalCents).toBe(30300);
    expect(q.payoutCents).toBe(93000); // 930.00 ₾
  });

  it("does not convert when paying out in euros", () => {
    const q = buildQuote({ amountCents: 20000, payoutCurrency: "EUR", eurGel: 3.1, rateSource: "test", policy, ttlMinutes: 10 });
    expect(q.payoutCents).toBe(20000);
    expect(q.rate).toBeNull();
  });

  it("expires after the quote window", () => {
    const now = new Date("2026-11-28T10:00:00Z");
    const q = buildQuote({ amountCents: 1000, payoutCurrency: "EUR", eurGel: 3.1, rateSource: "t", policy, ttlMinutes: 10, now });
    expect(isQuoteExpired(q, new Date("2026-11-28T10:09:00Z"))).toBe(false);
    expect(isQuoteExpired(q, new Date("2026-11-28T10:11:00Z"))).toBe(true);
  });

  it("rejects zero or fractional cents", () => {
    expect(() => buildQuote({ amountCents: 0, payoutCurrency: "EUR", eurGel: 3, rateSource: "t", policy, ttlMinutes: 1 })).toThrow();
  });
});

describe("exact lari amounts", () => {
  it("works out euros from the lari target, rounding up to the next cent", () => {
    // 1600 ₾ at 2.8406 = €563.2683... -> €563.27
    const q = buildQuote({ targetGelCents: 160000, payoutCurrency: "GEL", eurGel: 2.8406, rateSource: "t", policy, ttlMinutes: 10 });
    expect(q.amountCents).toBe(56327);
    expect(q.feeCents).toBe(563);
    expect(q.totalCents).toBe(56890);
    expect(q.payoutCents).toBe(160000); // exactly what was asked
    expect(q.fixedPayout).toBe(true);
  });

  it("does not add a cent from float noise", () => {
    expect(eurCentsForGel(93000, 3.1)).toBe(30000);
  });

  it("needs GEL payout and positive cents", () => {
    expect(() => buildQuote({ targetGelCents: 1000, payoutCurrency: "EUR", eurGel: 3, rateSource: "t", policy, ttlMinutes: 1 })).toThrow();
    expect(() => eurCentsForGel(0, 3)).toThrow();
  });
});
