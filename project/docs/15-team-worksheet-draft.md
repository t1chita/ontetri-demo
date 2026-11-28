# Hackathon Team Worksheet — OnTetri (draft, 28 Nov 2026)

Filled from what we have actually built and measured. Anything not yet done is marked **TO DO**; the evidence table contains no invented interviews.

**Team name:** OnTetri
**Members and roles:** Temuri "Temuka" Chitashvili, founder, product and engineering · [other members and roles: TO DO]
**Contact email:** hello@ontetri.ai

## 1. Customer and problem

- **Specific user group:** Georgians working in Italy (carers, cleaners, builders, 30–65) who send money every month to family in Georgia; their families who receive it.
- **Problem statement:** Georgian workers in Italy struggle to send money home quickly and cheaply because the usual options need an office visit during opening hours, a transfer code passed by phone, and hide most of the price in the exchange rate, resulting in lost free time and 2.4–10.9% of every transfer lost (plus ~1.7% more when euros are converted in the bank app).
- **How often / cost:** Monthly or more. 2025: 1.74 million transfers from Italy to Georgia worth $621.4M through money transfer systems (NBG), average $358. At today's prices families lose about €7–33 per €300 transfer (measured, 28 Nov 2026).
- **Existing workaround or competitor:** Ria, Western Union, MoneyGram, Intelexpress offices (cash, code); apps such as Wise, Remitly, Revolut (download, KYC, recipient's IBAN needed); sending euros and converting in the Georgian bank app.

## 2. Evidence

| Person / source | What happened recently? | Exact observation or quote | What changed in our thinking? |
|---|---|---|---|
| Public calculators: Ria, Western Union, Wise, Remitly (28 Nov 2026) | We priced €300 Italy → Georgian bank account in lari | WU 771.96 ₾ (10.9% cost), Ria 788.32 ₾ (7.5%), Wise 832.03 ₾ (2.4%), Remitly 841.62 ₾ (2.5%) vs 852.18 ₾ at the NBG rate | Our earlier belief that competitors charge ~1–1.8% was wrong. There is room to be the cheapest at 1–2% |
| Bank of Georgia rates page (28 Nov 2026, 14:43) | Checked what families get when they convert euros in the bank | NBG 2.8406, bank buys EUR at 2.7920 (−1.7%) | Euro payout + bank conversion is a hidden second loss; we pay out lari at the NBG rate |
| NBG money transfer statistics (2012–Oct 2026) | Pulled Italy → Georgia volumes | 2025: $621.4M, 1.74M transfers, avg $358 | Italy is a large corridor; average ticket ~€330 fits our €10–1000 limits |
| Our own end-to-end test (real phones, WhatsApp, 27–28 Nov) | Founder sent test transfers from his phone to a second phone | Bot understood Georgian with typos and mixed Russian; first version took a greeting as the recipient name; recipient got nothing outside WhatsApp's 24-hour window | Added greeting filter, transfer limits, recipient re-invite and template fallback |
| Stripe test payments (Italy account) | Measured real processing fees on €303 | Bank transfer €1.52 (0.5%), card €4.80 (1.5% + €0.25) | Cards don't fit a 1% fee; bank transfer becomes the default, cards cost more |
| Founder's observation (not an interview) | Many senders pay out in euros and the family converts later | — | Show the euro trap on the website and in the pitch |
| Interviews with Georgians in Italy | **TO DO**: 10–15 short calls (script in `07-interview-script.md`) | — | — |
| Waitlist sign-ups (website) | **TO DO**: count after sharing in Georgian groups in Italy | — | — |

## 3. Solution

- **Three solutions considered:** (1) a mobile app like Wise; (2) a web page with a transfer form; (3) a WhatsApp bot in Georgian with a secure payment page.
- **Selected solution and why:** the WhatsApp bot. Our users already use WhatsApp every day, don't want another finance app, and prefer to type or speak in Georgian. Félix Pago proved the model for US → Latin America.
- **One-sentence value proposition:** Send money from Italy to your family's Georgian bank card straight from WhatsApp, in Georgian, at the official National Bank rate with a 1% fee, with no office, no code and no app.
- **What is different from the current workaround?** No office visit or opening hours, no code to dictate, no app to install, the lari amount shown before paying at the official rate, status messages to both sides, and a repeat transfer in two taps ("იგივე").

## 4. Prototype

- **Main user journey:** sender writes "300 ევრო გოჩას" on WhatsApp → confirms the price (852.18 ₾) → pays on a secure page (bank transfer or card) → recipient gets a WhatsApp message, adds their card once → money arrives → recipient taps "მივიღე" → sender sees the confirmation.
- **Prototype links:** website https://ontetri.lovable.app · live demo https://ontetri-production.up.railway.app · demo video `demo/docs/ontetri-behind-the-scenes.mp4` · WhatsApp test number +1 555 150 4423 (allowed test phones only).
- **What is simulated vs functional?**
  - Functional: WhatsApp bot (Meta Cloud API), Georgian AI understanding (Groq), live NBG rate, payment page with Stripe test payments (card, 3-D Secure, SEPA bank transfer) and Tink pay-by-bank sandbox, Circle sandbox minting real test EURC, Solana devnet transfer, double-entry ledger, operator screen, website with live calculator.
  - Simulated: ID check (KYC), Georgian exchange conversion (live prices, simulated execution), payout to the recipient's bank card, the licensed partner.
- **Most important thing to test next:** whether Georgians in Italy trust a WhatsApp bot with their money and would switch from Ria/Intelexpress (interviews + waitlist), and which partner will run the regulated part.

## 5. Business and next steps

- **Who pays / who benefits?** The sender pays a 1% fee (min €1) by bank transfer; card about 1% more. The family benefits: more lari (official rate) and no branch visit.
- **How will you reach your first 10 users?** Georgian community groups in Italy (Facebook, Telegram, churches, carers' networks), the founder's personal network, the website waitlist, first transfer free.
- **Three biggest risks:** (1) no licensed partner agrees to a WhatsApp front end, or the price they offer kills the margin; (2) regulation in Italy: is OnTetri a technical provider or an agent needing registration (OAM)? (3) trust: will people pay through a link sent on WhatsApp?
- **One milestone achievable within 14 days:** 10 interviews with Georgians in Italy plus 50 waitlist sign-ups, and written price quotes from at least 2 partners (Intelexpress / Georgian VASP / Circle).
- **Support you need from an accelerator:** introductions to licensed remittance partners and Georgian banks (TBC, Bank of Georgia), a fintech lawyer for the Italian regulatory question, and help reaching the Georgian community in Italy.

## 6. Final pitch — five slides (the worksheet's 5-slide timing)

1. **Problem (30 s):** a carer in Bologna loses her day off and ~7–11% of €300 at Ria/WU; families lose another 1.7% converting euros. Italy → Georgia: $621M a year.
2. **Solution (30 s):** WhatsApp in Georgian → secure payment → lari on the card at the official rate, 1% fee.
3. **Live demo (90 s):** real phone: "300 ევრო გოჩას" → pay → second phone "გადმოგერიცხათ 852.18 ₾" → "მივიღე"; operator screen showing Circle EURC on Solana in seconds.
4. **Business model and customers (30 s):** 1% (min €1); bank transfer default; unit economics per transfer; first users from Georgian groups in Italy; waitlist number (TO DO).
5. **Team (30 s):** founder background (iOS, fintech), what we built in the hackathon, next 14 days, the ask (partner intros, lawyer).
