# OnTetri | Plan for Hack Days and the first pilot

**Decision for November 27:** Is there a specific group of Georgian senders in Italy whom OnTetri can reach and serve better, and what is the simplest credible way to deliver their transfers? Bring evidence to kickoff. The [hackathon](https://luma.com/dgf-8sz3) asks for a live test-money flow. Submission is November 29 at 15:00 Tbilisi time.

## 1. Prove the reason to switch

**The bet:** Georgian-language help and a familiar chat can convert card-ready senders who need help going digital or are poorly served by their current provider. The partner gets incremental customers and repeat transfers. The sender gets a simpler route to GEL bank deposit.

Interview five recent senders through one or two community channels you could use again. Ask them to walk through their last transfer. Record provider, branch or app, why they chose it, funding method, recipient steps, and whether they would try a test flow. Prioritize card-ready branch users and competitor users. Record cash preference and satisfied app users so you can see where the pitch is weak. Compare dated quotes for the same €200 total spend to the same GEL bank account. Use Wise, Western Union and an available MoneyGram or InteliExpress quote. Use quotes without moving money.

**Bring to kickoff:** One reachable segment, one recurring problem, and the number of people who encountered it and agreed to try the demo. Five interviews give a lead. A later pilot should measure first completed transfer and repeat use by prior provider and channel. [ONT-9](https://linear.app/ontetri/issue/ONT-9)

## 2. Find the simplest production route

Start with one licensed remittance provider responsible for the customer contract, EUR collection, verification, FX, GEL bank deposit, refunds and disputes. OnTetri owns the chat and customer acquisition. Confirm the Italian agent question and WhatsApp policy with the relevant provider, counsel and Meta before live launch. Keep full card, ID and recipient account details on the provider’s secure page in the proposed flow.

- **InteliExpress** is a corridor candidate. Ask whether an Italy-origin card-funded transfer can land as GEL in a TBC or Bank of Georgia account, who collects the EUR, and what checkout and status integration they can offer. [Partner network](https://inteliexpress.com/partner-companies/)
- **MoneyGram** is an optional benchmark or fallback. Its Georgia documentation covers the receiving leg. Ask about Italy origination, partner checkout, minimums and availability of test access. [Georgia payout](https://developer.moneygram.com/moneygram-developer/docs/direct-send-options-for-ge) · [Partner testing](https://developer.moneygram.com/moneygram-developer/docs/partner-application-pre-certification-certification-testing)
- **Stripe** is a checkout option if supported and approved under the provider’s arrangement. A standard Payment Link settles to the account holder’s linked bank account. GEL delivery to the family requires a remittance payout leg. Félix uses Stripe for card processing and is itself named as the remittance provider in its terms. [Payment Links](https://stripe.com/payments/payment-links) · [Stripe restrictions](https://stripe.com/legal/restricted-businesses) · [Félix terms §§2.1–2.2 and §37](https://www.felixpago.com/legal/terminos-de-uso) · [Stripe’s Félix case study](https://stripe.com/customers/felix)

**Partner pitch:** We want to bring you card-ready Georgian senders in Italy through community channels we can reach directly. Would you run the regulated transfer under your existing setup and judge a small pilot on first and repeat transfers we bring? Ask who owns the customer relationship, what the partner needs to see, and how compensation could work.

**Bring to kickoff:** One preferred route or a named blocker. Track public documentation, sandbox access and written production confirmation separately. Keep a backup as a replacement, with Kursi.ge outside the scope. [ONT-6](https://linear.app/ontetri/issue/ONT-6) · [ONT-7](https://linear.app/ontetri/issue/ONT-7)

## 3. Treat USDC as a settlement option

The sender pays EUR and the family receives GEL. A provider could settle internally in USDC and convert to GEL near payout. That could improve out-of-hours settlement or reduce intermediary costs. EUR → USDC → GEL adds two conversions, and fast settlement leaves a funding gap if the card charge settles later or is disputed.

Ask the same provider for a conventional quote and a USDC-settled quote for €200 total card spend to the same Georgian account. Compare net GEL, time to bank credit, fees and conversion spreads, who covers the funding gap, and the number of direct agreements OnTetri needs. Bridge documents EUR and USDC capabilities. Direct GEL bank payout for this use case is unconfirmed. Keep USDC optional unless the provider shows a meaningful gain under the same direct agreement. [Bridge](https://bridge.xyz/solutions/cross-border-payments) · [Banca d’Italia study on remittance costs](https://www.bancaditalia.it/pubblicazioni/mercati-infrastrutture-e-sistemi-di-pagamento/approfondimenti/2026-086/index.html?com.dotmarketing.htmlpage.language=1)

## 4. Build the weekend demo and decide what follows

1. Ask the organizer whether a simulated provider qualifies. Check Meta test access and the lead provider’s sandbox in parallel.
2. Demonstrate WhatsApp → quote showing total EUR and net GEL → hosted test checkout → delivery status. Show one successful transfer and one failed payment. Use synthetic data and test funds. Label simulated steps.
3. At kickoff, record the segment, evidence, preferred transfer route, demo scope and open questions. Proceed to plan a live pilot only when a licensed provider confirms the end-to-end setup and the legal and policy questions have been resolved. If the provider route is open, demo the experience and name the next commercial step. If interviews show weak switching interest, revisit the segment before adding integrations.

[Demo ticket](https://linear.app/ontetri/issue/ONT-10) · [Kickoff decision](https://linear.app/ontetri/issue/ONT-8)

## 5. First-time sender walkthrough

1. Welcome the sender to OnTetri in WhatsApp and ask how much they want to send from Italy to Georgia. Offer €100, €200, and Other amount. Start with no saved recipient.
2. Show the test quote before asking for personal details. Include total EUR charged, fee, exchange rate, and net GEL received. Offer Continue or Change amount.
3. Ask for the new recipient’s account-holder name and explain that they will receive a GEL bank deposit.
4. Open secure test checkout. Enter a synthetic Georgian IBAN, walk through a simulated first-time identity check, review the quote, and pay with a test card.
5. Return to WhatsApp and show Test payment confirmed. Show Simulated GEL deposit complete only after the demo payout reports delivery.

**Recovery path:** If the test IBAN is rejected, let the sender correct it in place or choose Get help. Support continues in the same WhatsApp chat with the transfer reference, amount, and failed step, then guides the sender back to the secure page. Preserve the draft and show any refreshed quote before payment. Keep full IBAN, ID, and card details on the secure page.

**Félix observation:** In the Mexico walkthrough, support joined the existing chat after repeated payout-detail errors and offered to register the recipient, review the summary, generate a payment link, and send a receipt. The screenshots end at the offer. For OnTetri, use the same-chat recovery pattern with sensitive details entered on the secure page.

**Support follow-up and resume:** In the observed Félix chat, support checked in at 12:08, sent a sign-off after inactivity at 12:11, and asked for a three-option support rating at 12:12. The screenshot does not show whether the draft could be resumed. For OnTetri, keep the transfer draft available when support signs off. Offer Resume transfer in the same chat and reconfirm an expired quote before payment. Support feedback is optional for the demo.
