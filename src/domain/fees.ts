import { Cents } from "./money.js";

export interface FeePolicy {
  percent: number; // e.g. 1.0 means 1%
  minCents: Cents;
}

export interface Quote {
  amountCents: Cents; // what the recipient's side is worth, in EUR
  feeCents: Cents; // OnTetri fee, added on top
  totalCents: Cents; // what the sender pays
  payoutCurrency: "GEL" | "EUR";
  rate: number | null; // EUR->GEL rate used (null when paying out in EUR)
  rateSource: string;
  payoutCents: Cents; // what the recipient receives, in payoutCurrency
  /** True when the sender asked for an exact lari amount ("1600 ლარი"); EUR was worked out from it. */
  fixedPayout?: boolean;
  expiresAt: string; // ISO time
}

export function calcFee(amountCents: Cents, policy: FeePolicy): Cents {
  const pct = Math.round((amountCents * policy.percent) / 100);
  return Math.max(pct, policy.minCents);
}

/**
 * Euro cents needed for the recipient to get exactly `gelCents` at the NBG rate, no margin.
 * Rounded up to the next cent so the recipient never gets less than asked.
 */
export function eurCentsForGel(gelCents: Cents, eurGel: number): Cents {
  if (!Number.isInteger(gelCents) || gelCents <= 0) throw new Error("Lari amount must be a positive number of cents");
  if (!(eurGel > 0)) throw new Error("Rate must be positive");
  // The epsilon stops float noise (e.g. 93000 / 3.1 = 30000.000000000004) from adding a cent.
  return Math.ceil(gelCents / eurGel - 1e-9);
}

export function buildQuote(args: {
  /** Euro amount to send. Ignored when targetGelCents is given. */
  amountCents?: Cents;
  /** Exact lari amount the recipient should get; the euro amount is computed from it (payout must be GEL). */
  targetGelCents?: Cents;
  payoutCurrency: "GEL" | "EUR";
  eurGel: number;
  rateSource: string;
  policy: FeePolicy;
  ttlMinutes: number;
  now?: Date;
}): Quote {
  const fixed = args.targetGelCents !== undefined;
  if (fixed && args.payoutCurrency !== "GEL") throw new Error("A lari target needs payoutCurrency GEL");
  const amountCents = fixed ? eurCentsForGel(args.targetGelCents!, args.eurGel) : args.amountCents;
  if (amountCents === undefined || !Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("Amount must be a positive number of cents");
  }
  const feeCents = calcFee(amountCents, args.policy);
  const now = args.now ?? new Date();
  const isGel = args.payoutCurrency === "GEL";
  return {
    amountCents,
    feeCents,
    totalCents: amountCents + feeCents,
    payoutCurrency: args.payoutCurrency,
    rate: isGel ? args.eurGel : null,
    rateSource: isGel ? args.rateSource : "no conversion",
    // NBG rate, no margin: recipient gets amount * official rate, or exactly the lari asked for.
    payoutCents: fixed ? args.targetGelCents! : isGel ? Math.round(amountCents * args.eurGel) : amountCents,
    ...(fixed ? { fixedPayout: true } : {}),
    expiresAt: new Date(now.getTime() + args.ttlMinutes * 60_000).toISOString(),
  };
}

/** Extra fee for paying by card, on top of the quote (bank transfer price). */
export function cardExtraCents(q: Pick<Quote, "amountCents">, percent: number): Cents {
  if (!(percent > 0)) return 0;
  return Math.round((q.amountCents * percent) / 100);
}

/** What the sender pays when choosing card. */
export function cardTotalCents(q: Pick<Quote, "amountCents" | "totalCents">, percent: number): Cents {
  return q.totalCents + cardExtraCents(q, percent);
}

export function isQuoteExpired(q: Quote, now = new Date()): boolean {
  return now.getTime() > new Date(q.expiresAt).getTime();
}
