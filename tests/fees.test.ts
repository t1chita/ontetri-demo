import { describe, expect, it } from "vitest";
import { buildQuote, calcFee, cardExtraCents, cardTotalCents, eurCentsForGel, isQuoteExpired } from "../src/domain/fees.js";
import { config } from "../src/config.js";
import { toCents } from "../src/domain/money.js";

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

describe("price: 1.5% by bank transfer, 2.5% by card", () => {
  const price = { percent: config.feePercent, minCents: toCents(config.feeMinEur) };

  it("charges €4.50 on €300 by bank transfer, so the sender pays €304.50", () => {
    const q = buildQuote({ amountCents: 30000, payoutCurrency: "GEL", eurGel: 2.8406, rateSource: "t", policy: price, ttlMinutes: 10 });
    expect(q.feeCents).toBe(450);
    expect(q.totalCents).toBe(30450);
    expect(q.payoutCents).toBe(85218); // the family still gets the full NBG-rate amount
  });

  it("charges €7.50 on €300 by card, so the sender pays €307.50", () => {
    const q = buildQuote({ amountCents: 30000, payoutCurrency: "GEL", eurGel: 2.8406, rateSource: "t", policy: price, ttlMinutes: 10 });
    expect(q.feeCents + cardExtraCents(q, config.cardExtraPercent)).toBe(750);
    expect(cardTotalCents(q, config.cardExtraPercent)).toBe(30750);
  });

  it("keeps the €1 minimum", () => {
    expect(calcFee(5000, price)).toBe(100); // 1.5% of €50 is €0.75
  });
});
