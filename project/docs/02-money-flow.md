# 02 — Money Flow & Business Models

## Where is the money taken from?

From the **sender's card or bank account in Italy** (e.g. a Postepay card topped up with cash, or a bank debit card). It is charged on a secure payment page run by the **licensed partner**, not by Ontetri.

```
Sender in Italy (WhatsApp chat with Ontetri)
   │  ① chooses amount + recipient, sees quote, confirms
   ▼
Secure payment page (licensed partner)        ← card / Postepay / bank
   │  ② EUR collected into the partner's safeguarded account
   ▼
Partner converts EUR → GEL                    ← FX happens here
   │  ③
   ▼
Payout in Georgia (partner's network / Georgian bank)
   │  ④ credits the recipient's account
   ▼
Family's TBC / Bank of Georgia account  →  WhatsApp: "You received 370 GEL"
```

**Ontetri never holds the money.** It runs the conversation, shows the quote, sends the payment link, and reports status. That is what lets Ontetri start without its own license — *if* the partner and its regulator accept the arrangement (to confirm with a lawyer).

**How Ontetri earns:** a share of the transfer fee and/or FX margin, agreed with the partner (revenue share), or a per-transfer fee paid by the partner.

## The three possible business models

| | **A. Front end on a licensed remitter** (recommended start) | **B. Agent of a licensed remitter** | **C. Own license** |
|---|---|---|---|
| What Ontetri is | Technology/distribution partner. Partner is the legal provider to the customer. | Registered agent acting on the partner's behalf. | The licensed provider itself. |
| Who holds the money | Partner | Partner | Ontetri |
| Who does KYC/AML | Partner (Ontetri may collect data on its behalf) | Partner, with agent duties | Ontetri |
| Registration needed by Ontetri | Possibly none — depends on role; lawyer must confirm | Agent registration (in Italy: OAM register of PSP agents) | EU payment institution (money remittance) + Georgian side |
| Capital | None | Low | EU money remittance: €20k under PSD2, rising to €40k under PSD3 |
| Time to launch | Weeks–months (partner contract + integration) | Months | 6–12+ months |
| Margin | Revenue share | Commission | Full fee + FX |
| Risk | Partner dependency | Partner dependency + compliance duties | Full compliance, fraud, capital risk |

**Plan:** start with **A**, move to **B** if the partner requires it, consider **C** only after real traction (thousands of transfers a month).

## Funding options for the sender

| Option | How it works | Phase |
|---|---|---|
| Debit card / Postepay | Pays on the partner's page via a link from WhatsApp. Cash users can top up Postepay with cash first. | 1 (MVP) |
| Apple Pay / Google Pay | Same page, one tap. | 1 if partner supports |
| Bank transfer (SEPA) | Slower, but cheapest. | 2 |
| Cash at stores (tabacchi / retail networks) | Bot gives a code, sender pays cash at a partner shop — like Félix's cash-at-stores. | 3 — needs a cash-collection partner |

## Payout options for the family

| Option | Notes |
|---|---|
| Bank account (TBC, BoG, others) by GE IBAN | Main option. Recipient's name must match the account / ID or payout fails. No code needed. |
| Cash at partner bank branch | Code sent **directly to the family member's WhatsApp**, not via the sender. |
| Card number payout | Possible with some providers; check with partner. |

## Where Kursi.ge fits (optional, later)

An earlier research draft proposed Kursi.ge as a separate EUR → GEL FX step. Its public merchant API covers conversion orders, rates, wallets and settlements, but does not mention licensing, remittance or third-party payouts ([docs.kursi.ge/merchant](https://docs.kursi.ge/merchant/)). Most remitters bundle FX with payout, so a separate FX hop adds a legal party, a settlement step and a failure point for a small rate gain. **Keep Kursi as a later optimisation**, only if a partner allows external FX and Kursi confirms in writing it can legally handle remittance funds.
