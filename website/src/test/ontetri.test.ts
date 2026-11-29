import { describe, expect, it } from "vitest";
import { amountSchema, cardTotal, fallbackQuote, waitlistSchema } from "@/lib/ontetri";
describe("Pilot rules", () => {
  it("charges 1.5% for 300 euros", () => {
    expect(fallbackQuote(300).feeEur).toBe(4.5);
    expect(fallbackQuote(300).totalEur).toBe(304.5);
  });
  it("charges 2.5% by card", () => {
    expect(fallbackQuote(300).cardTotalEur).toBe(307.5);
    expect(cardTotal({ ...fallbackQuote(300), cardTotalEur: undefined })).toBe(307.5);
    expect(fallbackQuote(10).cardTotalEur).toBe(11);
  });
  it("accepts the app option for current service", () => {
    expect(waitlistSchema.shape.current_service.safeParse("app").success).toBe(true);
  });
  it("charges at least one euro", () => {
    expect(fallbackQuote(10).feeEur).toBe(1);
  });
  it("uses the sample NBG rate without markup", () => {
    expect(fallbackQuote(300).rate).toBe(2.8406);
    expect(fallbackQuote(300).receive).toBe(852.18);
  });
  it("accepts only 10–1000 euros", () => {
    expect(amountSchema.safeParse(10).success).toBe(true);
    expect(amountSchema.safeParse(1000).success).toBe(true);
    expect(amountSchema.safeParse(9).success).toBe(false);
    expect(amountSchema.safeParse(1001).success).toBe(false);
  });
  it("requires explicit privacy consent", () => {
    const data = {
      name: "Nana",
      whatsapp: "+393331234567",
      city: "Bologna",
      current_service: "Ria",
      monthly_amount: "200_500",
    };
    expect(waitlistSchema.safeParse({ ...data, consent: true }).success).toBe(true);
    expect(waitlistSchema.safeParse({ ...data, consent: false }).success).toBe(false);
  });
});
