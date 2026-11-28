import { describe, expect, it } from "vitest";
import { computeEconomics, estimateStripeFee } from "../src/domain/economics.js";
import { getMarket, _resetMarketCache } from "../src/rates/market.js";

const base = {
  amountCents: 30000,
  feeCents: 300,
  totalCents: 30300,
  payoutCurrency: "GEL" as const,
  payoutCents: 85218, // 300 × 2.8406
  nbgRate: 2.8406,
  onrampFeePct: 0,
  exchangeSpreadPct: 0.5,
  payoutFeeGelCents: 0,
  pegBid: 0.9998,
  marketEurcGel: 2.83,
  networkFeeLamports: 5000,
  solEur: 140,
};

describe("unit economics", () => {
  it("charges the exchange spread to OnTetri, never to the recipient", () => {
    const e = computeEconomics({ ...base, stripeFeeCents: 480 });
    expect(e.deliveredCents).toBe(84791); // floor(300 × 2.8406 × 0.995 × 100)
    expect(e.fxCostCents).toBe(151); // 4.27 GEL shortfall / 2.8406, rounded up
    expect(e.stripeFeeSource).toBe("stripe");
    expect(e.netCents).toBe(300 - 480 - 151); // the 1% fee doesn't cover card + spread at €300
    expect(e.networkFeeEur).toBeCloseTo(0.0007, 6);
  });

  it("estimates Stripe's European card price when the real fee is unknown", () => {
    expect(estimateStripeFee(30300)).toBe(480); // 1.5% + €0.25
    expect(computeEconomics(base).stripeFeeSource).toBe("estimate");
  });

  it("handles euro payouts and extra costs", () => {
    const e = computeEconomics({ ...base, payoutCurrency: "EUR", payoutCents: 30000, nbgRate: null, onrampFeePct: 0.1, stripeFeeCents: 480 });
    expect(e.deliveredCents).toBe(29850);
    expect(e.fxCostCents).toBe(150);
    expect(e.onrampFeeCents).toBe(30);
    expect(e.exchangeRate).toBeNull();
  });

  it("reads Kraken and CoinGecko responses", async () => {
    _resetMarketCache();
    const prev = process.env.MARKET_DATA;
    delete process.env.MARKET_DATA;
    const fake = (async (url: string) =>
      new Response(
        JSON.stringify(
          url.includes("kraken")
            ? { result: { EURCEUR: { a: ["0.99990000"], b: ["0.99980000"] } } }
            : { "euro-coin": { eur: 0.9991, gel: 2.83 }, solana: { eur: 140.2, gel: 397 } },
        ),
      )) as unknown as typeof fetch;
    const m = await getMarket(fake);
    process.env.MARKET_DATA = prev;
    _resetMarketCache();
    expect(m.eurcEur).toEqual({ bid: 0.9998, ask: 0.9999, source: "Kraken EURC/EUR" });
    expect(m.eurcGel?.price).toBe(2.83);
    expect(m.solEur?.price).toBe(140.2);
  });
});

describe("Circle key safety", () => {
  it("accepts only sandbox keys", async () => {
    const { circleKey } = await import("../src/config.js");
    expect(circleKey("")).toBe("");
    expect(circleKey("SAND_API_KEY:abc:def")).toBe("SAND_API_KEY:abc:def");
    expect(() => circleKey("LIVE_API_KEY:abc:def")).toThrow(/sandbox/);
  });
});
