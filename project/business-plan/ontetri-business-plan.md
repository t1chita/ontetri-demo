# OnTetri Business Plan

November 2026 · Live version (editable): https://claude.ai/artifact/SRnMbeJFFQKPEXCTg9zb46

## Executive summary

OnTetri lets Georgians abroad send money home by chatting on WhatsApp, in Georgian, with the money landing straight in the family's bank account. We start on the Italy → Georgia route as the front end of a licensed transfer company, then expand to Germany, Greece and Israel.

- **Market.** Georgia received **$3.65B** through money transfer companies in 2025 (8.1M transfers). Our four target routes send **$1.51B** a year. Italy alone sends **$621M** in **1.74M** transfers, about 145,000 a month, at an average of $358. (National Bank of Georgia.)
- **Gap.** Ria, Western Union and MoneyGram carry 95% of the Italy route through agent shops. No one offers a chat-first, Georgian-language service.
- **Model.** We earn a few dollars per transfer: about $3 as a partner front end, about $4.50 as a registered agent, about $6 with our own EU license (estimates).
- **Revenue estimate, year 3 run rate.** Conservative $78k, **base $374k** (6,200 transfers a month), ambitious $1.03M.
- **Break-even.** About 960 transfers a month while lean (0.7% of the Italy route), about 6,000 with a funded team.
- **Stage.** Product in development. No users, revenue or signed partners yet. Next milestone: a partner agreement and a hackathon demo in late November 2026.

All revenue and cost figures in this plan are estimates built on NBG data; they must be checked against partner terms and live price quotes.

## Problem and solution

Sending money home from Italy today means a trip to an agent shop, cash at the counter, and a code that the family must take to a bank or branch in Georgia. It happens every month, so the hassle repeats every month.

**Who has the problem.** Georgians working in Italy, many of them in home care and domestic work, who send a few hundred euros a month to family. The NBG data shows ~145,000 Italy → Georgia transfers a month with almost no seasonal swing, which points to regular family support.

**OnTetri's solution.** The whole transfer runs inside a WhatsApp chat in Georgian:

1. The sender writes to OnTetri and picks an amount. The chat shows the fee, the exchange rate and the GEL the family will receive.
2. The sender pays by card (or Postepay) on a secure page run by the licensed partner, linked from the chat. WhatsApp Pay is not available in Italy, so payment is never inside the chat.
3. The partner converts EUR to GEL and pays out to the family's Georgian bank account.
4. Sender and family both get status messages in WhatsApp until the money arrives.

**Why WhatsApp works.** Félix Pago built this model for US → Latin America, raised a $15.5M Series A in 2024, and started on licensed partners before taking its own licenses.

**How we compete.** On ease and language, not on price. We aim to charge close to the market (~3% all in) and win on convenience, trust in Georgian, and money straight to the bank.

## Market

Georgia received $3.65B through money transfer companies in 2025, up 8.5% on 2024 and 3.4x the 2015 level. Bank wires are not included, so the true total is higher. The 2022–23 peak ($4.4B) was money that came with arrivals from Russia and is fading; Russia fell another 18% in Jan–Oct 2026.

| Sending country | 2025 inflows | vs 2019 |
| --- | --- | --- |
| USA | $683M | 3.8x |
| Italy (target) | $621M | 2.6x |
| Russia | $468M | 1.1x |
| Germany (target) | $319M | 6.4x |
| Greece (target) | $294M | 1.5x |
| Israel (target) | $279M | 1.7x |
| Türkiye | $113M | 1.2x |
| Spain | $94M | 2.0x |

The EU sends $1.64B (45%). In Jan–Oct 2026 all four target routes grew again, from +6% (Italy) to +19% (Israel).

**Italy in detail (2025).** 1.74M transfers, the most of any country; average $358; ~145,000 a month. Ria has 49.5% of the route, Western Union 30.0%, MoneyGram 15.1%, Intelexpress 4.8% (down to 2.6% by October 2026).

**Average transfer by route.** Greece $295, Italy $358, USA $480, Germany $611, Israel $870; all of Georgia $451.

**A warning from 2026.** Koronapay carried $704M (19.3%) in 2025, mostly from Russia, and fell to zero in August 2026. Share can move fast, and one partner is a single point of failure.

### Market sizing

| Level | Definition | Money sent, 2025 | Transfers, 2025 | Revenue pool at ~3% (estimate) |
| --- | --- | --- | --- | --- |
| TAM | All money-transfer inflows to Georgia | $3.65B | 8.1M | ~$110M |
| SAM | Italy, Germany, Greece, Israel | $1.51B | 3.57M | ~$45M |
| Beachhead | Italy only | $621M | 1.74M | ~$19M |
| SOM | OnTetri base case, year 3 | $28M | 75k | $374k net to OnTetri |

The revenue pool assumes customers pay about 3% in fees plus exchange margin, our estimate, to be checked against dated quotes from Ria, Western Union, MoneyGram, Intelexpress and Wise.

## Business model and unit economics

OnTetri earns per transfer, and earns more as it takes on more of the regulated work. The customer price stays near the market, about 3% all in (roughly $11 on a $358 transfer).

| Phase | OnTetri's role | Who holds the money | Net revenue per transfer (estimate) | Capital needed |
| --- | --- | --- | --- | --- |
| 1. Now | Front end or referral partner of a licensed remitter | Partner | ~$3.00 (~0.8%) | None |
| 2. With traction | Registered agent of an EU payment institution (OAM register in Italy) | Partner | ~$4.50 (~1.2%) | Low |
| 3. At scale | Own EU payment institution license, passported | OnTetri | ~$6.00 (~1.7%) after payout partner, card and FX costs | €20k+ capital, compliance team |

**Cost per transfer (estimate).** About $0.40 in phase 1, rising to about $0.80 once we carry KYC checks and fraud losses ourselves.

**Fixed costs per month (estimate).** $2.5k lean; $8k with founder salary and one support person; $25k with a funded team including compliance staff.

**Break-even = fixed costs ÷ (revenue per transfer − cost per transfer).**

| Stage | Fixed cost / month | Revenue per transfer | Break-even transfers / month | Share of Italy route |
| --- | --- | --- | --- | --- |
| Lean | $2.5k | $3.00 | ~960 | 0.7% |
| Small team | $8k | $4.50 | ~2,050 | 1.4% |
| Funded team | $25k | $5.00 | ~5,950 | 4.1% |

Pricing ideas to test: first transfer free, a flat fee per transfer, referral credit for both sides.

## Go-to-market

- **Community first.** Georgian Facebook groups in Italy, churches, associations and diaspora pages. The OnTetri Facebook Page is live; an anonymous Georgian survey is running.
- **Referrals.** Credit for both sides after a first successful transfer.
- **The family side.** Recipients get a WhatsApp message when money arrives, which shows OnTetri to the people who ask relatives to send.
- **Receiving-bank co-marketing (later).** TBC Bank or Bank of Georgia.
- **Sequencing.** Italy, then Greece and Germany through the same EU setup, then Israel. The US comes last.

**Early targets.** 10–15 sender interviews; 50 real pilot transfers with repeat use; ~1,000 transfers a month by end of 2027.

## Operations, partners and regulation

OnTetri never holds customer money in phase 1. A licensed partner collects EUR, runs identity and anti-money-laundering checks, converts to GEL and pays out. OnTetri runs the chat, the quote, the payment link and the status updates.

| Partner | Why | Key question |
| --- | --- | --- |
| Intelexpress | Georgian, EU-licensed, network in Italy and Georgia, powers MoneyTO's digital transfers; losing share in Italy | Will it let a WhatsApp front end originate transfers? |
| MoneyGram | Account deposit to all Georgian banks; APIs | Sandbox needs a signed agreement |
| Thunes / TerraPay | Payout networks listing Georgia | Who collects EUR in Italy? |
| TBC Bank / Bank of Georgia | Receiving side | Co-branding or a receiving API? |

Two payout partners by phase 2. Regulation: Italy needs a Banca d'Italia payment institution license, an EU passport, or agent registration; a fintech lawyer must confirm the phase 1 role. WhatsApp policy does not prohibit money transfer; card details are never collected in chat.

**Technology.** WhatsApp Business API, conversation logic, partner integration (payment link and status webhooks), admin view. Built by the founder, an iOS developer on TBC's business banking app.

**Team.** Solo founder today; first hires: Georgian-speaking support/operations, then a compliance officer.

## Financial projections and scenarios

| Scenario | Share of each route | Transfers / month | Money sent / year | Net revenue / transfer | Net revenue / year |
| --- | --- | --- | --- | --- | --- |
| Conservative | Italy 1% | 1,450 | $6M | $4.50 | $78k |
| Base | Italy 3%, Greece 1.5%, Germany 1.5% | 6,240 | $28M | $5.00 | $374k |
| Ambitious | Italy 6%, Greece 4%, Germany 4%, Israel 2% | 14,270 | $67M | $6.00 | $1.03M |

| Year | Stage | Transfers in year | Net revenue | Costs | Result |
| --- | --- | --- | --- | --- | --- |
| 2027 | Lean pilot, Italy; ramp to ~1,000/month | ~5,000 | ~$15k | ~$32k | ~−$17k |
| 2028 | Small team, agent, add Greece; ~3,000/month | ~26,000 | ~$104k | ~$112k | ~−$8k |
| 2029 | Funded team, license, add Germany; ~6,200/month | ~55,000 | ~$275k | ~$344k | ~−$69k |

**Funding need (estimate).** About $150k over three years in the base case. Full model: `business-plan/ontetri-revenue-model.xlsx`.

## Roadmap, risks and next steps

1. **Validate (now to Q1 2027).** Partner talks, interviews, lawyer, quotes, hackathon demo. Gate: a partner agrees in writing.
2. **Pilot Italy (2027).** Gate: 50 real transfers, under 2% failures, repeat use.
3. **Grow and add Greece (2028).** Gate: break-even at small-team cost.
4. **Own license, Germany and Israel (2029).** Gate: funding for licensing.

| Risk | How we reduce it |
| --- | --- |
| No partner agrees | Five partners in parallel; pitch a Georgian bank |
| Price pressure | Compete on ease; test first-transfer-free |
| Partner failure | Second payout partner by phase 2 |
| WhatsApp policy change | Written check; web fallback |
| Cash-preferring senders | Postepay top-up now; cash-in later |
| Regulatory reading | Lawyer's opinion; agent path ready |

### Sources

- National Bank of Georgia, Money Transfers report, pulled 2026-11-20 (`market-data/`). Money transfer systems only.
- TechCrunch on Félix Pago's Series A (May 2024); MoneyTO × Intelexpress; MoneyGram developer docs for Georgia; OnTetri `docs/`.
