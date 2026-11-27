import { config } from "../config.js";

export interface Rate {
  eurGel: number;
  source: string; // shown to users, e.g. "NBG official rate 28.11.2026"
  live: boolean;
}

let cache: { rate: Rate; fetchedAt: number } | null = null;
const TTL_MS = 30 * 60_000;

/**
 * Official EUR->GEL rate from the National Bank of Georgia's public API.
 * Falls back to FALLBACK_EUR_GEL when the API can't be reached (e.g. offline demo).
 */
export async function getEurGel(fetchImpl: typeof fetch = fetch): Promise<Rate> {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) return cache.rate;
  try {
    const res = await fetchImpl(
      "https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/?currencies=EUR",
      { signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) throw new Error(`NBG HTTP ${res.status}`);
    const data = (await res.json()) as { date: string; currencies: { code: string; quantity: number; rate: number }[] }[];
    const eur = data[0]?.currencies.find((c) => c.code === "EUR");
    if (!eur || !eur.rate) throw new Error("EUR missing in NBG response");
    const day = new Date(data[0].date).toLocaleDateString("en-GB");
    const rate: Rate = { eurGel: eur.rate / (eur.quantity || 1), source: `NBG official rate, ${day}`, live: true };
    cache = { rate, fetchedAt: Date.now() };
    return rate;
  } catch {
    return { eurGel: config.fallbackEurGel, source: "NBG rate (offline fallback)", live: false };
  }
}

export function _resetRateCache() {
  cache = null;
}
