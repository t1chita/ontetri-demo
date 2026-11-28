# 14 — How we set the 1% fee, and every cost we pay

28 November 2026. **Measured** = we saw it ourselves (live API, real test payment, public calculator). **Estimate** = our assumption until a partner quote arrives. Arithmetic is ours.

## 1. How the 1% was set

Three checks, all must pass:

1. **Below what families lose today (measured).** For €300 to a Georgian bank account, the real cost (fee + exchange-rate markup) is: Western Union 10.9%, Ria 7.5%, Wise card 3.1%, Remitly 2.5%, Wise bank transfer 2.4% (`10-competitor-quotes.md`). Converting a euro payout in the Bank of Georgia app costs another 1.7%. So anything up to ~2% all-in is still the cheapest; 1% is clearly cheaper and easy to say.
2. **Above our cost per transfer on the cheap route (measured + estimate).** Bank transfer route today: Stripe bank transfer 0.5% (measured €1.52 on €303) + exchange spread 0.2–0.5% (estimate) + network/payout ≈ €0.1–0.2 (estimate) → about **0.7–1.0%**. With a partner's collection at a flat €0.10–0.30 (estimate), it falls to **~0.3–0.6%**.
3. **Simple and transparent.** The family always gets the NBG official rate with no markup, and the fee is shown separately. No hidden FX margin, unlike most competitors.

Result: **1% (minimum €1) for bank transfer**, and **cards cost about 1% more** (card processing alone is 1.5% + €0.25). The minimum €1 covers the fixed parts on small transfers (card €0.25, payout cents).

How the fee is calculated in code (`demo/src/domain/fees.ts`): fee = max(1% × amount, €1), in whole cents; the sender pays amount + fee; the recipient gets amount × NBG rate.

## 2. Money in per transfer

| Amount sent | Fee (1%, min €1) |
|---|---|
| €50 | €1.00 |
| €100 | €1.00 |
| €300 | €3.00 |
| €500 | €5.00 |
| €1000 (max) | €10.00 |

Italy → Georgia average transfer in 2025: **$358** (NBG: $621.4M over 1.74M transfers, money transfer systems only). So the average fee is about **€3.30**.

## 3. Money out per transfer (variable costs)

| Cost | Today (demo stack) | Target (with partners) | Status |
|---|---|---|---|
| Collecting money, bank transfer | Stripe 0.5% (€1.52 on €303) | Partner / pay-by-bank flat ≈ €0.10–0.30 | Measured / estimate |
| Collecting money, card | Stripe 1.5% + €0.25 (€4.80 on €303) | Interchange++ ≈ 0.5–0.8% (EU debit cards) | Measured / estimate |
| EUR → EURC (Circle Mint) | 0% in sandbox | 0% for business accounts | To confirm with Circle |
| Solana network fee | 5,000 lamports ≈ €0.0003 | Same | Measured |
| EURC → GEL (Georgian exchange spread vs NBG) | 0.5% (assumed in demo) | 0.2–0.3% | Estimate, quotes requested |
| Payout to TBC/BoG card or IBAN | €0 in demo | ≈ 0–0.5 GEL (€0–0.20) | Estimate |
| WhatsApp messages | Free inside the 24-hour window | Utility templates for recipients outside it: a few cents each | To check Meta's price list for Georgia |
| AI (Groq) per message | ~€0.0001 | Same | Estimate |
| ID check (KYC), once per new sender | Simulated | ≈ €1–2 per check (Sumsub-type) | Estimate |
| Fraud and chargeback reserve (cards) | — | 0.1–0.3% of card volume | Estimate |
| Partner revenue share (if Route A: Intelexpress / MoneyGram) | — | Unknown, could replace several lines above | Biggest unknown |

### One €300 transfer, three setups

| | Fee in | Collection | Spread | Other | **Net** |
|---|---|---|---|---|---|
| Today, bank transfer (measured Stripe, 0.5% spread) | €3.00 | −€1.52 | −€1.51 | ≈ €0 | **−€0.03** |
| Today, card (measured Stripe, 0.5% spread) | €3.00 | −€4.80 | −€1.51 | ≈ €0 | **−€3.31** |
| Card with +1% card price (€6.00 fee) | €6.00 | −€4.80 | −€1.51 | ≈ €0 | **−€0.31** |
| Target, partner bank collection (€0.20) + 0.25% spread + €0.15 payout | €3.00 | −€0.20 | −€0.75 | −€0.15 | **+€1.90** |

The live demo books these costs per order (operator screen → "Unit economics"; ledger account `processing_costs`).

## 4. Money out every month (fixed costs)

| Cost | Rough monthly | Status |
|---|---|---|
| Hosting (Railway) | $5–20 | Estimate, depends on usage |
| Domain, email (ontetri.ai) | ~$5 | Estimate |
| WhatsApp Business number (verified) | Platform free; pay per template message | Meta pricing |
| AI API (Groq / Claude) | <$20 at pilot volume | Estimate |
| Stripe / Circle / Tink accounts | No monthly fee at pilot level (Stripe); Circle and Tink terms to confirm | To confirm |
| Partner onboarding or minimums | Unknown | Ask in quote requests |
| Lawyer (fintech, Italy) | One-time ≈ €1–3k for the first opinion | Estimate |
| Marketing to first users | €0–300 (Georgian community groups in Italy, Facebook) | Estimate |
| Team | Founders unpaid during pilot | Decision |

Later, with our own license: capital €20k (PSD2) or €40k (PSD3), compliance officer, audits. Not needed while a licensed partner does the regulated part.

## 5. Revenue pool (for the pitch)

Italy → Georgia via money transfer systems, NBG data (`market-data/`):
- 2024: **$567.0M**, 1.71M transfers (avg $332)
- 2025: **$621.4M**, 1.74M transfers (avg $358)
- 2026 Jan–Oct: **$542.3M**, 1.44M transfers (avg $378)

At a 1% fee, the whole Italy corridor is a **~$6.2M/year** fee pool. 1% market share ≈ 17,000 transfers ≈ **$62k/year** in fees; 5% ≈ $310k/year. Excludes bank SWIFT transfers and Greece/Cyprus.

Not financial advice; partner quotes will replace the estimates.

## 6. Stripe Italy price list (checked 28 Nov 2026, stripe.com/en-it/pricing)

Note: stripe.com/pricing without a country shows US prices (2.9% + 30¢); our account is Italian, so the Italian page applies.

| Method | Price | On €303 | Note |
|---|---|---|---|
| Standard EEA card | 1.5% + €0.25 | €4.80 | matches our test payment |
| Premium EEA card (business/corporate) | 2.8% + €0.25 | €8.73 | corrects the earlier 1.9% figure |
| UK card | 2.5% + €0.25 | €7.83 | +2% if currency conversion |
| International card | 3.15% + €0.25 | €9.79 | +2% if currency conversion |
| SEPA bank transfer (what the demo uses) | 0.5%, cap €5 | €1.52 | matches our test payment |
| Pay by Bank | 0.5% + €0.25 | €1.77 | worse than bank transfer |
| SEPA Direct Debit | €0.35 flat | €0.35 | cheapest, but the payer can reverse it for 8 weeks with no reason (EU rule) — too risky for transfers that are already paid out |
| Card dispute | €20 received + €20 to respond | — | per dispute |

Sources: https://stripe.com/en-it/pricing and https://stripe.com/en-it/pricing/local-payment-methods

## 7. Adyen public price list (checked 28 Nov 2026, adyen.com/pricing)

Adyen charges a fixed processing fee per transaction ($0.13 on the page as shown to us; EU versions of the page show €0.11) + Interchange++ + 0.60% for Visa/Mastercard. No setup or monthly fees, but **a minimum invoice depending on industry or business model** (amount only from sales), an eligibility list of businesses they won't serve, and "fees are indicative".

On €306, normal EU card (our arithmetic; scheme fees are an estimate):

| Part | Debit / prepaid (Postepay) | Credit |
|---|---|---|
| Interchange (EU cap) | 0.2% = €0.61 | 0.3% = €0.92 |
| Scheme fees (estimate 0.1–0.2%) | €0.31–0.61 | €0.31–0.61 |
| Adyen markup 0.60% | €1.84 | €1.84 |
| Fixed fee | ≈ €0.11–0.12 | ≈ €0.11–0.12 |
| **Total** | **≈ €2.87–3.18** | **≈ €3.18–3.49** |
| Stripe for comparison | €4.84 | €4.84 |

Net on a €300 transfer with a 0.5% exchange spread: card fee 2% → ≈ +€1.0 to +€1.6; card fee 1% → ≈ −€1.4 to −€2.0. Business and non-EU cards have uncapped interchange and cost more.

Source: https://www.adyen.com/pricing (FAQ: minimum invoice, eligibility, indicative fees).

## 8. Sumsub (ID check / KYC) — public pricing + their email (28 Nov 2026)

From https://sumsub.com/pricing/ (user verification):

| Plan | Per successful verification | Minimum per month | Includes |
|---|---|---|---|
| Basic | $1.35 | $149 | ID document, liveness + face match, reusable KYC, email/phone — "for non-regulated businesses" |
| Compliance | $1.85 | $299 | Basic + AML screening, ongoing AML monitoring, proof of address — "for regulated businesses" |
| Custom | quote | — | non-doc checks, business verification, transaction monitoring |

- Free trial: 14 days, 50 free checks (confirmed in Sumsub's email to Temuri). Charged only for successful verifications. The monthly minimum is credit: checks above it are charged pro rata.
- Price is the same for any document country (EU, Georgia) — their email.
- WhatsApp flow supported: generate a verification link (permalink) by API and send it in the chat; it opens in the mobile browser (document + liveness). WebSDK for the pay page.
- Production needs our company's due diligence in their dashboard. Support by chat/email only, no calls.

What it means for us (our arithmetic):
- A money transfer service needs AML screening → the **Compliance** plan: $1.85 per new sender, once (reusable).
- The **$299/month minimum** is the real cost at pilot stage: with 50 new senders a month it is ≈ $6 per sender. It is covered by margin only at ~160+ transfers a month at the target +€1.9.
- If the licensed partner does KYC itself (likely for Intelexpress/MoneyGram), we may not need Sumsub at all. Ask each partner whether they do KYC or rely on ours.
