# 11 — Quote requests: the emails, and how to reach people on a weekend

Goal: real prices for the two backend routes, so we can pick one (see `10-competitor-quotes.md` and the demo's unit economics).

- **Route A — partner wholesale:** Intelexpress, MoneyGram, Thunes.
- **Route B — stablecoin:** Circle Mint (EUR → EURC) + a Georgian exchange (EURC → GEL) + a SEPA collection partner.
- **Funding:** virtual IBAN / SEPA Instant provider, and a cheaper card acquirer.

The partnership pitch emails are in `06-outreach-templates.md`. These are shorter: they ask for **numbers**. Send from `temuri@ontetri.ai` if the domain mailbox works, otherwise Gmail is fine for a first contact. Replace `[ ]`.

Contact addresses below are not verified. Use the contact or partnership form on each official website, or a named person you find on LinkedIn.

---

## 1. Intelexpress (wholesale, Italy → Georgia)

**Subject:** Wholesale pricing request — Italy → Georgia, bank payout in GEL

Hello,

I'm Temuri Chitashvili, founder of Ontetri (Tbilisi). We are building a WhatsApp-based way for Georgians in Italy to send money home. We are not a payment institution and don't want to hold funds; we're looking for a licensed partner to run the transfers, with Ontetri bringing customers through WhatsApp.

Could you share indicative pricing for:

1. Italy (EUR) → Georgia (GEL), payout to TBC / Bank of Georgia accounts and cards: fee per transfer and FX margin vs the NBG rate, at €200 and €500.
2. The same with payout in EUR.
3. Funding options on your side: card, SEPA transfer, cash.
4. Whether a partner can originate transfers via API or a hosted page, and the onboarding requirements.

We expect [X] transfers per month in the pilot (Italy, Georgian community). A short call next week would be great.

Best regards,
Temuri Chitashvili · Ontetri · [phone] · ontetri.ai

---

## 2. MoneyGram (partner / API)

**Subject:** Partner API pricing — Italy → Georgia account deposit

Hello,

I'm Temuri, founder of Ontetri. We're building a WhatsApp front end for Georgians in Italy sending money to family in Georgia, and we're evaluating MoneyGram as the licensed rail behind it.

Could you tell us:

1. Whether MoneyGram works with third-party front ends (API or hosted checkout) for EU senders.
2. Indicative pricing for Italy → Georgia account deposit (TBC, Bank of Georgia), EUR → GEL: fee and FX margin at €200 / €500.
3. If available for this corridor, the stablecoin on/off-ramp pricing (EURC/USDC).
4. Minimum volumes and onboarding steps.

Thank you,
Temuri Chitashvili · Ontetri · [phone]

---

## 3. Thunes (payout network)

**Subject:** Payout pricing — Georgia (GEL bank accounts), EU-originated

Hello,

Ontetri is building WhatsApp-based remittances from Italy to Georgia. We're looking for a payout network for GEL bank deposits in Georgia.

1. Payout fee per transaction to Georgian bank accounts and cards, and your FX for EUR → GEL.
2. Payout speed (instant / same day) and supported banks.
3. Requirements for a sending partner (we will work through a licensed EU institution).

Best regards, Temuri Chitashvili · Ontetri

---

## 4. Circle (Circle Mint, EU)

**Subject:** Circle Mint for an EU remittance flow (EUR ↔ EURC)

Hello,

We're building a remittance product from Italy to Georgia that would move value as EURC on Solana, with a licensed Georgian exchange converting to GEL.

1. Can a business in our position (Georgian company, working with an EU licensed partner) open Circle Mint, and through which Circle entity?
2. Fees for EUR → EURC minting and EURC → EUR redemption, and settlement times (SEPA Instant?).
3. Minimums and onboarding requirements.

Thank you, Temuri Chitashvili · Ontetri

---

## 5. Georgian exchanges (NBG-registered VASPs), send to 2–3

Pick 2–3 from the NBG registry of virtual asset service providers (nbg.gov.ge).

**Subject:** Business conversion EURC/USDC → GEL with bank payout

გამარჯობა,

მე ვარ თემური ჩიტაშვილი, Ontetri-ს დამფუძნებელი. ვაშენებთ სერვისს, რომლითაც იტალიაში მცხოვრები ქართველები ოჯახს WhatsApp-ით უგზავნიან ფულს. ბიზნეს-კონვერტაცია და გადახდა გვჭირდება:

1. EURC (ან USDC) → GEL კონვერტაციის კურსი ან სპრედი ეროვნული ბანკის კურსთან შედარებით, თვეში [X] ევროს მოცულობაზე.
2. ლარის გადარიცხვა TBC/BoG ანგარიშზე ან ბარათზე, ერთ ტრანზაქციაზე, API-ით: საკომისიო და სისწრაფე.
3. Solana-ზე EURC/USDC-ის მიღება: გაქვთ თუ არა.
4. ბიზნეს-ანგარიშის და KYB-ის მოთხოვნები.

შეგვიძლია მოკლე შეხვედრა მომავალ კვირას?

პატივისცემით, თემური ჩიტაშვილი · Ontetri · [ტელეფონი]

---

## 6. SEPA collection / virtual IBAN (if not using Stripe)

Candidates: an open-banking or virtual-IBAN provider active in Italy (examples: TrueLayer, Tink, Fabrick).

**Subject:** Pricing for SEPA Instant pay-ins with per-customer references (Italy)

Hello, we need to collect EUR from consumers in Italy by SEPA Instant (bonifico istantaneo), either by pay-by-bank or by per-customer virtual IBANs, with a webhook when funds arrive. Could you share the per-transaction price, monthly fees, and whether funds can be collected into a licensed partner's account rather than ours? Thank you. Temuri · Ontetri

---

## 7. Card acquirer with interchange++ (Adyen, Nexi, Checkout.com, or Stripe custom pricing)

**Subject:** Interchange++ pricing for EU consumer debit cards (remittance)

Hello, we expect mostly EU consumer debit and prepaid cards (e.g. Postepay) for a remittance use case, average ticket around €250. Could you quote interchange++ (scheme fees and your markup) and any monthly minimums? Thank you. Temuri · Ontetri

---

## How to reach them on a weekend

Most of these teams don't answer on Saturday or Sunday. A plan that still uses the weekend:

1. **Send everything this weekend anyway.** Emails sent on Saturday sit at the top of the inbox on Monday morning. Use the official "Contact sales" or "Partners" forms; they go straight into a sales queue.
2. **LinkedIn on Sunday evening.** Search "[company] partnerships" or "business development Georgia / CIS / remittances". Send a connection request with a two-line note and the email subject. Personal messages get read faster than forms.
3. **Georgian partners by phone on Monday at 10:00 Tbilisi time:** Intelexpress, the exchanges, TBC/BoG business desks. Ask for business development or partnerships. Georgian companies often reply faster by phone or WhatsApp than by email.
4. **Warm intros, this weekend:** ask the hackathon organisers, mentors and judges, Startup Georgia / GITA contacts, and Georgian fintech founders who know someone at Intelexpress, TBC, BoG or a VASP. One intro beats ten cold emails.
5. **Track it in one table** (company, contact, date sent, follow-up date, answer). Follow up once on Wednesday if there's no reply.
6. **Prices you can collect yourself today:** public calculators (done for Ria, WU, Wise, Remitly in `10-competitor-quotes.md`), Stripe's public pricing, and the exchanges' public order books.

Not legal or financial advice. Before signing anything, check it with the fintech lawyer.
