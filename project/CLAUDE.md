# CLAUDE.md — Ontetri

Context for any Claude session working in this folder. Read this first, then `README.md` and `docs/`.

## What Ontetri is

A **WhatsApp-first money transfer service** for Georgians living in **Italy** sending money to family in **Georgia**.

- Sender chats with a WhatsApp bot (amount, recipient, payout method, quote), then pays by card on a secure web page linked from the chat.
- Family receives **GEL** in their Georgian bank account (TBC, Bank of Georgia, others) — no office visit, no transfer code.
- Inspired by **Félix Pago** (US → Latin America, WhatsApp chatbot + card link, $15.5M Series A 2024, ~$8B processed per the company in Sept 2026).
- Name: **Ontetri** (domain ontetri.ai). Earlier working names (Gza etc.) are dropped — don't use them.

## Founder

Temuri "Temuka" Chitashvili — iOS developer in Tbilisi (SwiftUI, fintech experience). Speaks Georgian (native) and English. Prefers concrete tasks over general advice, honest criticism, and short answers.

## Current status (Nov 2026)

- **Hackathon demo built (28 Nov 2026)** in `demo/`: stablecoin direction (EUR → EURC on Solana → Georgian exchange → lari). WhatsApp-style simulator, Georgian AI chat, payment page, devnet transfer, ledger. Partners are simulated. See `demo/README.md` and `demo/docs/YOUR-TASKS.md`.
- Planning docs are in `docs/` (feasibility, money flow, partners, regulation, plan, outreach templates, interview script, risks).
- Next step is **Phase 1 validation** in `docs/05-plan.md`: partner outreach, 10–15 interviews with Georgians in Italy, live quotes, NBG data, WhatsApp policy check, fintech lawyer consult.

## Key decisions (don't reopen without a reason)

1. **One corridor first: Italy → Georgia.** Greece and Cyprus later (EU passporting).
2. **Ontetri never holds money.** It is the WhatsApp front end on top of a **licensed partner** that collects EUR, does KYC/AML, FX and GEL payout. Own license (EU money remittance: €20k capital under PSD2, €40k under PSD3) only after traction.
3. **Compete on convenience, not price.** Incumbents (Intelexpress ~1–1.8% partner tariffs, Wise) are already cheap. Félix also coexists with cheap incumbents (Intermex, Western Union).
4. **Card-first funding** (incl. Postepay topped up with cash). Cash-in at stores is a later phase.
5. **Payment happens on a linked web page, not inside WhatsApp.** Native WhatsApp Pay isn't available in Italy. Never collect card numbers in chat.
6. **Transfers, not payments.** The product is remittance (sending money home), not merchant payments.
7. **Kursi.ge** (EUR→GEL FX) is an optional later optimisation, not part of the core flow — its public API doesn't show remittance or third-party payout capability.
8. Frame Ontetri as **fintech with AI inside** (e.g. voice notes in Georgian), not an "AI startup".

## Partner candidates

Intelexpress (Georgian, EU-licensed, own network in Italy, pays out at TBC/BoG), MoneyTO-type digital remitters, MoneyGram (account deposit to all Georgian banks), Thunes, TerraPay, Wise Platform, and TBC / Bank of Georgia as receiving + distribution partner (Félix/Nubank-style). Details in `docs/03-partners.md`.

## Planned user flow (from studying Félix)

Landing page (amount + WhatsApp number) → deep link `wa.me/<number>?text=...` → bot asks one question per message: amount in EUR → recipient full name **as on ID** → payout (TBC / BoG / cash) → recipient account → summary with fee, rate, GEL received → Confirm → secure partner page (sender ID + card) → chat confirmation + reference → recipient gets a WhatsApp "You received X GEL" message. Repeat-send shortcut ("Send €200 to Nino again?") and status updates (paid → sent → delivered).

## Working conventions

- Docs are Markdown in `docs/`, numbered `NN-topic.md`; keep `README.md` as the index.
- Cite sources with links for any market, legal or partner claim; mark unverified figures and own arithmetic clearly.
- Not legal or financial advice — say so where it matters and point to a lawyer.
- Use current info: check the web for anything about regulation, partners, WhatsApp policy or prices before stating it.
- When a tech stack is eventually chosen, a previously drafted direction was: Node/TypeScript + WhatsApp Cloud API + partner hosted checkout for the bot; Vite + TypeScript + Three.js/GSAP for a scroll-story landing page. Treat as a suggestion, not a decision.

## Open questions

See `docs/08-risks-and-open-questions.md`. Biggest: will any licensed partner accept a WhatsApp front end, and is Ontetri a technical service provider or an agent (OAM registration) under Italian law?
