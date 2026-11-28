# 04 — Regulation (plain words)

_Not legal advice. Every point below must be confirmed by a lawyer in Italy/EU and in Georgia before handling real money._

## Italy / EU (where the money is collected)

- **Money transfer is a regulated payment service.** In the EU it's called *money remittance* (PSD2). Only licensed payment institutions, e-money institutions or banks can provide it — or their registered agents.
- **License cost if we ever get our own:** money-remittance-only payment institution needs €20,000 initial capital under PSD2; the agreed PSD3 text raises it to €40,000. A full payment institution needs €125,000 (→ €150,000 under PSD3). Sources: [Buckingham Capital](https://www.buckinghamcapitalconsulting.com/post/eu-payment-institution-licence-how-to-get-authorised-in-europe-2026), [A&L Goodbody](https://www.algoodbody.com/files/uploads/news_insights_pub/PSD3-PSR_Article_for_Fintechs_06.pdf)
- **Passporting:** a license from one EU country can be used across the EEA, so one license covers Italy, Greece and Cyprus later.
- **Agents are registered.** Payment institutions that use agents in Italy — including EU institutions from other member states — must report them to the OAM register, including whether the agent provides money remittance. Sources: [Osborne Clarke](https://osborneclarke.com/insights/psps-and-iemls-italy-now-live-oam-register-contracting-parties-and-agents), [OAM](https://www.organismo-am.it/)
- **Key legal question for us:** is Ontetri a *technical service provider* (never touches funds — generally outside licensing) or an *agent* (needs registration)? It depends on the contract and on what Ontetri does (e.g. collecting KYC data, giving quotes). **Ask the lawyer and the partner.**
- **AML:** money transfer is a high-risk sector in Italy; expect strict KYC, transaction limits and monitoring — handled by the partner, but our flow must support it (ID checks, name matching, limits).

## Georgia (where the money is paid out)

- **Money remittance is defined in law** as a payment service where funds are transferred without accounts being opened for payer and payee. Source: [Law of Georgia on Payment Systems and Payment Services](https://matsne.gov.ge/en/document/view/1673253)
- **Non-bank payment service providers register with the National Bank of Georgia (NBG).** Commercial banks, microbanks and microfinance organizations are automatically authorized and don't need PSP registration. Sources: [NBG — law on payment services](https://nbg.gov.ge/en/page/law-on-payment-services), [Andersen Georgia](https://ge.andersen.com/?p=5907)
- **Cost if we ever register:** PSP registration fee GEL 10,000 ([NBG](https://nbg.gov.ge/en/page/payment-system-operators-group-3)); a secondary guide cites GEL 50,000 entry capital and 1–3 months ([RegAlert](https://regalert.today/guides/fintech/GE)) — verify with NBG.
- **GEL is the only legal means of payment in Georgia**, so payouts to Georgian accounts settle in GEL. Source: [Andersen Georgia](https://ge.andersen.com/?p=6100)
- **For the MVP:** payout is done by the partner or a Georgian bank, so Ontetri doesn't need NBG registration — confirm with a Georgian lawyer.

## WhatsApp (the channel)

- WhatsApp Business Policy prohibits certain regulated goods/services, including payday loans, paycheck advances, P2P lending, debt collection and bail bonds. Money transfer is **not** listed as prohibited. Source: [WhatsApp Business Policy](https://whatsappbusiness.com/policy/)
- **Never ask for full card or bank account numbers in the chat.** Card details go on the partner's secure page. Source: [policy summary](https://docs.bot.space/whatsapp-commerce-policy-34)
- **Automation must offer a human escalation path** (human agent, phone, email, etc.). Source: [policy summary](https://learn.rasayel.io/en/books/whatsapp/whatsapp-business/whatsapp-business-messaging-policy)
- Meta reviews the whole online presence (website, ads, templates) and can restrict accounts. Keep marketing clean and compliant.
- **Open point:** a GE IBAN is a bank account number. Collecting the *recipient's* IBAN in chat may conflict with the "no account numbers" rule — consider collecting it on the secure page instead. Confirm with Meta/BSP.
- Native WhatsApp Pay is not available in Italy; payment happens on a linked web page (same as Félix in the US).

## Summary table

| Area | MVP requirement for Ontetri | Later (own license) |
|---|---|---|
| Italy/EU | Contract with licensed partner; possibly agent registration (OAM) | Money-remittance payment institution (€20k → €40k capital) |
| Georgia | None if partner/bank pays out (confirm) | NBG PSP registration |
| WhatsApp | Business verification, policy check, human escalation, no card/account numbers in chat | Same |
