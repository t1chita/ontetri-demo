# 01 — Feasibility: Can money move Italy → Georgia via WhatsApp?

## Verdict

| Question | Answer | Confidence |
|---|---|---|
| Can money technically move from Italy to a Georgian bank account in GEL? | **Yes.** Several providers already do it. | High |
| Can the *conversation* (amount, recipient, quote, confirmation) happen in WhatsApp? | **Yes.** Félix Pago does exactly this in the US. | High |
| Can the *payment itself* happen inside WhatsApp in Italy? | **No.** Native WhatsApp Pay is not available in Italy. Payment happens on a secure web page linked from the chat — the same as Félix. | High |
| Is WhatsApp allowed for a money-transfer business? | **Very likely yes.** Money transfer is not on WhatsApp's prohibited list (payday loans, P2P lending, debt collection are). Needs a written check. | Medium |
| Can Ontetri do this alone, today, without a license? | **No.** Holding, converting or paying out other people's money is regulated in Italy/EU and in Georgia. | High |
| Can Ontetri do this as the front end of a licensed partner? | **Yes, if a partner agrees.** This is the main thing to validate. | Medium — depends on partner answers |

**Overall: feasible, with one critical dependency — finding a licensed partner willing to let a WhatsApp front end sit on top of its Italy → Georgia service.**

## Evidence that the corridor already works

- **Bank-account payout in GEL from Italy exists.** Western Union lists Italy → Georgia with cash (GEL, EUR, USD) and bank-account (GEL) payout. Source: [Western Union](https://www.westernunion.com/blog/no/slik-sender-du-penger-til-georgia/)
- **MoneyGram account deposit covers all Georgian banks**, in USD, EUR and GEL. Source: [MoneyGram Developer — Georgia](https://developer.moneygram.com/moneygram-developer/docs/direct-send-options-for-ge)
- **Wise sends GEL to any Georgian bank account** using the recipient's full name and GE IBAN. Source: [Wise — GEL transfers](https://wise.com/help/articles/2932350/guide-to-gel-transfers)
- **Intelexpress** (Georgian, EU-licensed) has its own network in Italy and pays out at Georgian banks including TBC and Bank of Georgia. See [03-partners.md](03-partners.md).
- **Remittance APIs** (Thunes and others) list Georgia as a payout country. Source: [paymentproviders.io — Georgia](https://paymentproviders.io/country/ge?offset=120)

## Evidence that WhatsApp-first transfers work

- **Félix Pago** (US → Latin America): WhatsApp chatbot with voice notes, a secure link for card details, payout to bank or cash. Raised a $15.5M Series A in 2024 while growing ~30% month over month; by Sept 2026 the company says it has moved over $8B (company-stated, unaudited). Source: [TechCrunch, May 2024](https://techcrunch.com/2024/05/28/felix-pago-raises-15-5-million-to-help-latino-workers-send-money-home-via-whatsapp/)
- **WhatsApp policy**: prohibited categories include payday loans, paycheck advances, P2P lending, debt collection and bail bonds — not money transfer. Businesses must not ask for full card or account numbers in chat. Sources: [WhatsApp Business Policy](https://whatsappbusiness.com/policy/), [policy summary](https://learn.rasayel.io/en/books/whatsapp/whatsapp-business/whatsapp-business-messaging-policy)

## What blocks us (in order of severity)

1. **Licensing** — we can't touch the money. → Solved by the partner model (see [02-money-flow.md](02-money-flow.md)).
2. **A partner must say yes** — remitters may not allow a third-party front end, or may want high volumes. → Validate first (see [05-plan.md](05-plan.md), Phase 1).
3. **Price** — incumbents are already cheap (Intelexpress ~1–1.8% is unverified for Italy → Georgia; real quotes 28/11/2026: Wise 2.4–3.1%, Remitly 2.5%, Ria 7.5%, WU 10.9% all-in, see docs/10-competitor-quotes.md). → We compete on convenience, not price.
4. **Cash users** — many senders hold cash. → Phase 1: card-first (cash → Postepay card → pay online). Cash-in at stores later.
5. **WhatsApp dependency** — Meta can change rules. → Written policy check; keep a web fallback.

## Why it's still worth doing

- The pain is specific: today the sender visits an office, the family visits a bank and types a code.
- The market is real: Georgia receives roughly $285M–$350M a month in remittances (≈$3.5–4B a year, own arithmetic from monthly National Bank of Georgia data reported by Civil Georgia and others), and the EU and US are the growing sources.
- The model is proven elsewhere (Félix), and nobody owns "WhatsApp-first" for Georgia yet (to verify in interviews and competitor checks).
