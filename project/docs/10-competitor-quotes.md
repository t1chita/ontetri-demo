# 10 — Competitor quotes: €300 Italy → Georgia (bank account, lari)

Collected **28 November 2026, ~06:40 Tbilisi time** from each provider's public calculator or pricing API (no login, no money moved). Prices change daily; repeat before using in a pitch.

Benchmark: **NBG official rate 2.8406 GEL per EUR** (28/11/2026). Live market mid at the same time: 2.8322 (Wise mid-market).
"Real cost" = how much less lari the family gets than if the sender's whole payment were converted at the NBG rate. It combines the visible fee and the hidden exchange-rate markup. Arithmetic is ours.

| Provider | How | Sender pays | Fee | Rate used | Family gets | Real cost vs NBG |
|---|---|---|---|---|---|---|
| Western Union | default method on wu.com/it (delivery method not confirmed) | €304.99 | €4.99 | 2.5732 | 771.96 ₾ | **10.9%** |
| Ria | card → bank | €300.00 (fee inside) | €7.50 | 2.6951 | 788.32 ₾ | **7.5%** |
| Wise | card → bank | €300.00 (fee inside) | €8.52 | 2.8322 (mid) | 825.52 ₾ | **3.1%** |
| Remitly | everyday rate, €100–399.99 tier | €303.99 | €3.99 | 2.8054 | 841.62 ₾ | **2.5%** |
| Wise | bank transfer → bank | €300.00 (fee inside) | €6.22 | 2.8322 (mid) | 832.03 ₾ | **2.4%** |
| **OnTetri (planned)** | 1% fee, NBG rate, no margin | €303.00 | €3.00 | 2.8406 | 852.18 ₾ | **1.0%** |
| MoneyGram | calculator needs interaction; not collected yet | | | | | |
| Intelexpress | no public Italy → Georgia calculator found; ask partner | | | | | |

## What this means

- The cheap-looking fees hide most of the price in the exchange rate. Ria and Western Union take 5–9% through the rate alone.
- Even Wise and Remitly cost about **2.4–3.1%** on this corridor, not ~1%. (Our earlier "Intelexpress ~1–1.8%" came from Uzbek/Armenian bank tariff tables for transfers *from there*, not Italy → Georgia; treat it as unverified.)
- OnTetri at 1% would be the cheapest by a wide margin. That leaves room: **even 1.5–2% all-in would still beat Wise and Remitly**, and would cover card costs (see the unit economics on the admin page). Pricing decision still open.
- Card funding raises the price everywhere (Wise: 2.4% by bank transfer vs 3.1% by card), which matches our own cost picture.

## The euro payout trap

Many senders pay out in euros and let the family convert later. Bank of Georgia buys euros at **2.7920** vs the NBG official **2.8406** (28/11/2026, 14:43), which is **1.7% less**. For €300 that's 837.60 ₾ instead of 852.18 ₾ (−14.58 ₾ ≈ −€5), on top of the transfer company's euro-payout fee (e.g. Remitly €5.99 at €300–499.99), so about 3.6% below the official rate overall. Paying out in lari at the NBG rate avoids the second conversion. Details: `13-figjam-content.md`, section D.

## Sources (accessed 28/11/2026)

- Ria Italy → Georgia calculator: https://www.riamoneytransfer.com/en-it/send-money-to-georgia/
- Western Union Italy EUR → GEL converter: https://www.westernunion.com/it/en/currency-converter/eur-to-gel-rate.html
- Wise public price API (EUR 300 → GEL, profile country IT): https://wise.com/gateway/v1/price?sourceAmount=300&sourceCurrency=EUR&targetCurrency=GEL&profileCountry=IT
- Remitly Italy → Georgia pricing: https://www.remitly.com/it/en/georgia/pricing
- MoneyGram Italy → Georgia: https://www.moneygram.com/it/en/corridor/georgia
- NBG official rate via the demo's rate module (nbg.gov.ge API)
- Bank of Georgia commercial rates (EUR buy 2.7920 / sell 2.8720, 28/11/2026 14:43): https://bankofgeorgia.ge/en/currencies
- Background: World Bank Remittance Prices Worldwide, average cost of sending from Italy 7.04% (March 2024): https://documents1.worldbank.org/curated/en/099053025160028449/pdf/P179351-627082db-1078-448b-9b66-660ea3287ace.pdf

Not financial advice. First-transfer promotions (Ria code, Remitly, MoneyGram) are excluded: they don't reflect the repeat price.
