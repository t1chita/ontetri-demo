import { Cents } from "./money.js";

/**
 * Unit economics of one transfer, in integer cents (EUR unless noted).
 *
 * Money path: card (Stripe) -> on-ramp EUR->EURC -> Solana -> Georgian exchange EURC->GEL/EUR -> bank payout.
 * The recipient always gets exactly what the quote promised (NBG rate, no margin). Whatever the real
 * market chain costs on top of that is OnTetri's cost, paid out of the 1% fee. This shows whether
 * the fee actually covers it.
 */
export interface Economics {
  feeCents: Cents; // what the sender paid us
  stripeFeeCents: Cents;
  stripeFeeSource: "stripe" | "estimate";
  stripeFeeNote?: string;
  onrampFeeCents: Cents;
  eurcSent: number; // EURC units (6 decimals as a float for display)
  pegBid: number | null; // Kraken EURC/EUR bid at the time (peg health)
  networkFeeLamports: number;
  networkFeeEur: number; // sub-cent, display only
  exchangeRate: number | null; // effective EURC->GEL rate the exchange gave (null for EUR payout)
  marketEurcGel: number | null; // CoinGecko cross-check
  deliveredCents: Cents; // what the exchange actually delivered, in payout currency
  fxCostCents: Cents; // promised - delivered, converted to EUR, rounded up
  payoutFeeCents: Cents;
  netCents: Cents; // fee minus all costs (network fee ignored: sub-cent)
}

/** Stripe's standard European card price, used only when the real fee isn't available (simulated mode). */
export const estimateStripeFee = (totalCents: Cents) => Math.round(totalCents * 0.015) + 25;

export function computeEconomics(a: {
  amountCents: Cents; // euros sent (what the recipient side is worth)
  feeCents: Cents;
  totalCents: Cents;
  payoutCurrency: "GEL" | "EUR";
  payoutCents: Cents; // promised to the recipient
  nbgRate: number | null; // EUR->GEL used in the quote
  stripeFeeCents?: Cents; // real fee from Stripe, when known
  stripeFeeNote?: string;
  onrampFeePct: number;
  exchangeSpreadPct: number;
  payoutFeeGelCents: Cents;
  pegBid: number | null;
  marketEurcGel: number | null;
  networkFeeLamports: number;
  solEur: number | null;
}): Economics {
  const stripeFeeCents = a.stripeFeeCents ?? estimateStripeFee(a.totalCents);
  const onrampFeeCents = Math.round((a.amountCents * a.onrampFeePct) / 100);
  // OnTetri pays the on-ramp fee on top, so the full amount becomes EURC (1 EURC per euro, Circle Mint model).
  const eurcCents = a.amountCents;
  const keep = 1 - a.exchangeSpreadPct / 100;
  const isGel = a.payoutCurrency === "GEL";
  const rate = isGel ? (a.nbgRate ?? 0) * keep : null;
  const deliveredCents = Math.floor(isGel ? eurcCents * (a.nbgRate ?? 0) * keep : eurcCents * keep);
  const shortfall = Math.max(0, a.payoutCents - deliveredCents); // in payout currency
  const fxCostCents = isGel && a.nbgRate ? Math.ceil(shortfall / a.nbgRate - 1e-9) : shortfall;
  const payoutFeeCents = a.nbgRate ? Math.ceil(a.payoutFeeGelCents / a.nbgRate - 1e-9) : 0;
  const networkFeeEur = a.solEur ? (a.networkFeeLamports / 1e9) * a.solEur : 0;
  return {
    feeCents: a.feeCents,
    stripeFeeCents,
    stripeFeeSource: a.stripeFeeCents === undefined ? "estimate" : "stripe",
    ...(a.stripeFeeNote ? { stripeFeeNote: a.stripeFeeNote } : {}),
    onrampFeeCents,
    eurcSent: eurcCents / 100,
    pegBid: a.pegBid,
    networkFeeLamports: a.networkFeeLamports,
    networkFeeEur,
    exchangeRate: rate,
    marketEurcGel: a.marketEurcGel,
    deliveredCents,
    fxCostCents,
    payoutFeeCents,
    netCents: a.feeCents - stripeFeeCents - onrampFeeCents - fxCostCents - payoutFeeCents,
  };
}
