/**
 * Live market data for the crypto leg, from public APIs (no keys):
 * - EURC/EUR order book top from Kraken (the peg the on-ramp relies on)
 * - EURC/GEL and SOL/EUR from CoinGecko (cross-check and network-fee pricing)
 * Cached for 60 seconds. Every field can be null when a source is down; callers fall back.
 */
export interface MarketSnapshot {
  eurcEur: { bid: number; ask: number; source: string } | null;
  eurcGel: { price: number; source: string } | null;
  solEur: { price: number; source: string } | null;
  fetchedAt: string;
}

let cache: { snap: MarketSnapshot; at: number } | null = null;
const TTL_MS = 60_000;

async function getJson(url: string, fetchImpl: typeof fetch): Promise<any> {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(4000), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${url} HTTP ${res.status}`);
  return res.json();
}

export async function getMarket(fetchImpl: typeof fetch = fetch): Promise<MarketSnapshot> {
  // Tests run offline: MARKET_DATA=off returns an empty snapshot.
  if (process.env.MARKET_DATA === "off") return { eurcEur: null, eurcGel: null, solEur: null, fetchedAt: new Date().toISOString() };
  if (cache && Date.now() - cache.at < TTL_MS) return cache.snap;
  const [kraken, gecko] = await Promise.allSettled([
    getJson("https://api.kraken.com/0/public/Ticker?pair=EURCEUR", fetchImpl),
    getJson("https://api.coingecko.com/api/v3/simple/price?ids=euro-coin,solana&vs_currencies=eur,gel", fetchImpl),
  ]);
  const snap: MarketSnapshot = { eurcEur: null, eurcGel: null, solEur: null, fetchedAt: new Date().toISOString() };
  if (kraken.status === "fulfilled") {
    const t = kraken.value?.result?.EURCEUR;
    const bid = Number(t?.b?.[0]);
    const ask = Number(t?.a?.[0]);
    if (bid > 0 && ask > 0) snap.eurcEur = { bid, ask, source: "Kraken EURC/EUR" };
  }
  if (gecko.status === "fulfilled") {
    const g = gecko.value;
    if (g?.["euro-coin"]?.gel > 0) snap.eurcGel = { price: g["euro-coin"].gel, source: "CoinGecko EURC/GEL" };
    if (g?.solana?.eur > 0) snap.solEur = { price: g.solana.eur, source: "CoinGecko SOL/EUR" };
  }
  cache = { snap, at: Date.now() };
  return snap;
}

export function _resetMarketCache() {
  cache = null;
}
