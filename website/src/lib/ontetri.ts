import { z } from "zod";

export const config = {
  apiBase: "https://ontetri-production.up.railway.app",
  whatsapp:
    "https://wa.me/15551504423?text=%E1%83%92%E1%83%90%E1%83%9B%E1%83%90%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%91%E1%83%90",
  survey: "https://forms.gle/PiNqPDrMTXHjWMbT8",
  facebook: "https://www.facebook.com/profile.php?id=61596767549512",
  contactEmail: "t1chitashvili@gmail.com",
  showComparison: true,
};
export const amountSchema = z.number().min(10).max(1000);
export const quoteSchema = z.object({
  sendEur: z.number(),
  feeEur: z.number(),
  totalEur: z.number(),
  cardTotalEur: z.number().optional(),
  receive: z.number(),
  receiveCurrency: z.string(),
  rate: z.number(),
  rateSource: z.string(),
  feePercent: z.number(),
  withinLimits: z.boolean(),
});
export type Quote = z.infer<typeof quoteSchema>;
/** Fee rule: 1.5% by bank transfer, 2.5% by card, minimum €1 either way. */
export function feeFor(amount: number, percent: number) {
  return Math.max(1, Math.round(amount * percent) / 100);
}
/** Card total from the quote response; derived from the 2.5% rule only if the API omits it. */
export function cardTotal(quote: Quote) {
  return quote.cardTotalEur ?? Math.round((quote.sendEur + feeFor(quote.sendEur, 2.5)) * 100) / 100;
}
export function fallbackQuote(amount: number): Quote {
  amountSchema.parse(amount);
  const fee = feeFor(amount, 1.5);
  return {
    sendEur: amount,
    feeEur: fee,
    totalEur: Math.round((amount + fee) * 100) / 100,
    cardTotalEur: Math.round((amount + feeFor(amount, 2.5)) * 100) / 100,
    receive: Math.round(amount * 2.8406 * 100) / 100,
    receiveCurrency: "GEL",
    rate: 2.8406,
    rateSource: "28/11/2026",
    feePercent: 1.5,
    withinLimits: true,
  };
}
export const waitlistSchema = z.object({
  name: z.string().trim().min(2).max(100),
  whatsapp: z.string().regex(/^\+[0-9]{8,15}$/),
  city: z.string().trim().min(2).max(100),
  current_service: z.enum([
    "Ria",
    "Western Union",
    "MoneyGram",
    "Intelexpress",
    "bank",
    "app",
    "other",
  ]),
  monthly_amount: z.enum(["under_200", "200_500", "over_500"]),
  consent: z.literal(true),
});
