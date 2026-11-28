# 03 — Partners

The partner does the regulated part: collecting EUR, KYC/AML, FX, and paying out GEL. Ontetri brings the WhatsApp experience and the customers.

## What we need from a partner (must-haves)

1. Legally provides Italy-originating transfers to Georgia.
2. Pays out to Georgian bank accounts in GEL (ideally all banks, at least TBC and BoG).
3. Hosted payment/KYC page or API we can link from WhatsApp.
4. Allows a third-party branded front end (white label or co-branded).
5. Status webhooks (paid, sent, delivered, failed) so we can update the chat.
6. Realistic minimum volume for a startup.

## Candidates

| Partner | Type | Why consider | Main question | Source |
|---|---|---|---|---|
| **Intelexpress** | Georgian remittance system, licensed in the EU/UK, own network in Italy and Georgia | Already serves exactly this corridor; pays out at TBC, BoG and other Georgian banks; partnered with London-based MoneyTO for digital transfers to Georgia (2025) | Will they let a WhatsApp front end originate transfers, like MoneyTO? | [GMT — about Intelexpress](https://gmtonline.co.il/en/?p=10073), [MoneyTO × Intelexpress](https://www.moneyto.co.uk/news/moneyto-partners-with-intelexpress-to-launch-fee-free-money-transfers-to-georgia) |
| **MoneyTO-type digital remitters** | Licensed digital remittance operators already using Intelexpress payout | Proof that a digital front end on Intelexpress payout works | Do they operate from Italy? Would they white-label? | [MoneyTO Georgia](https://www.moneyto.co.uk/georgia) |
| **MoneyGram** | Global remitter with developer APIs | Account deposit to all Georgian banks in GEL/USD/EUR | Do they work with small partners? Italy origination via API? | [MoneyGram — Georgia](https://developer.moneygram.com/moneygram-developer/docs/direct-send-options-for-ge) |
| **Thunes** | Cross-border payout network (B2B) | Lists Georgia; built for fintechs | Is Thunes payout-only? Who collects EUR in Italy? | [Thunes API](https://docs.thunes.com/money-transfer/v2/) |
| **TerraPay** | Cross-border payout network (B2B) | Similar to Thunes | Georgia coverage and minimums | [TerraPay developers](https://developers.terrapay.com/) |
| **Wise Platform** | Wise's rails sold to banks/businesses | Strong GEL payout, low cost | Do they partner at startup scale? Consumer front-end allowed? | [Wise GEL guide](https://wise.com/help/articles/2932350/guide-to-gel-transfers) |
| **TBC Bank / Bank of Georgia** | Receiving banks | Félix's best deals were with receiving-side players (Mercado Pago, Nubank). A Georgian bank gains customers and inflows | Would they co-brand, promote to relatives abroad, or offer a receiving API? | — |

## Likely combinations

- **Simplest:** one end-to-end remitter (Intelexpress or MoneyGram) does collection + FX + payout. Ontetri = front end.
- **Fintech stack:** an EU licensed payment institution collects EUR + a payout network (Thunes/TerraPay) pays GEL. More integration, more flexibility.
- **Bank-led:** a Georgian bank offers receiving + promotes Ontetri; a remitter handles the Italy side.

## Questions to ask every partner

1. Can a Georgian/EU software company run a branded WhatsApp-first front end while you provide the regulated Italy → Georgia service?
2. In that setup, who is the legal provider to the customer, and does Ontetri need any registration (e.g. as your agent in Italy)?
3. Do you offer a hosted payment + KYC page, or an API? Do you support Apple Pay / Google Pay / Postepay?
4. Payout: which Georgian banks, which currencies, how fast, what recipient data is required?
5. Status webhooks: paid, sent, delivered, failed, refunded?
6. Who handles KYC, sanctions screening, fraud, refunds, complaints and recipient verification?
7. Fees: your cost per transfer, FX margin, revenue share for Ontetri, minimum volumes, onboarding fees, reserves?
8. Cash: can transfers created online be paid in cash at your agents in Italy?

Ready-to-send versions: [06-outreach-templates.md](06-outreach-templates.md)
