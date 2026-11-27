# Architecture

## The idea in one line

Euros in, lari out, over WhatsApp. Underneath, the money moves as a euro stablecoin (EURC) on Solana, so it's fast and cheap, but users never see crypto.

## Money flow (example: Nana sends €300 to Ana)

```
Nana (WhatsApp)                        OnTetri                                   Partners
───────────────                        ───────                                   ────────
"300 ევრო ანას"  ──►  AI understands → asks phone → asks lari/euro
                      quote: €300 + €3 fee = €303, Ana gets 930.00 ₾ (NBG rate, no margin)
taps Confirm     ──►  order created, payment link sent
pays €303 on page ─►  ID check (first time) + card       ──►  EU on-ramp (MiCA licensed) takes card,
                                                               gives 300 EURC
                      OnTetri wallet ── 300 EURC on Solana ──►  Georgian exchange (NBG-registered)
                                                               converts at NBG rate → 930.00 ₾
                                                          ──►  pays Ana's BOG/TBC card
Ana (WhatsApp)   ◄──  "გადმოგერიცხათ 930.00 ₾"  [მივიღე ✅]
Nana             ◄──  "ანამ დაადასტურა"
```

Fee: OnTetri keeps the €3 minus partner costs (estimated €2.25 on €300; see the board). Target fee stays below Ria's 2% until OnTetri has its own license.

## Components

| Component | File | Demo | Production |
|---|---|---|---|
| Chat channel | `channels/whatsapp.ts`, `channels/bus.ts` | Simulator page; WhatsApp Cloud API code ready | WhatsApp Cloud API, verified business, approved templates |
| Understanding | `agent/groq.ts`, `agent/claude.ts`, `agent/rules.ts` | Groq or Claude structured output (`LLM_PROVIDER`); rule parser offline or on error | Same, plus voice notes (speech to text), eval set of real messages |
| Conversation | `conversation.ts` | In-memory per phone | Same logic, state in Postgres |
| Pricing | `domain/fees.ts`, `rates/nbg.ts` | 1% (min €1), NBG API | Same; rate from exchange partner, checked against NBG |
| Orders | `domain/order.ts` | State machine with events | Same, plus idempotency keys and retries |
| Ledger | `domain/ledger.ts` | Double-entry in memory | Postgres, daily reconciliation against partner statements |
| ID check | `server.ts /kyc` | Any name + photo passes | Sumsub or Veriff web SDK; AML screening |
| Card payment | `server.ts /pay` | Test cards | On-ramp partner's hosted card fields (OnTetri never sees card numbers) |
| Solana | `chain/solana.ts` | Own test token on devnet, or simulated | Circle EURC on mainnet, keys in Turnkey/Fireblocks, small hot wallet |
| Exchange + payout | `partners/exchange.ts` | Simulated with delay | Georgian VASP API (Whitebit Georgia, Cryptal, GECRYPTO shortlist) |
| Behind the scenes | `public/admin.html` | Live order timeline + ledger | Internal back office with refunds and support tools |

## Order states

```
awaiting_payment → paid → on_chain → exchanged → paid_out → confirmed
                                          └→ waiting_for_recipient_details → paid_out
awaiting_payment → cancelled           paid / on_chain / exchanged → refunded
```

Only `transition()` changes a status, and every change adds an event that the admin screen shows.

## Ledger accounts (EUR cents)

| Step | Debit | Credit |
|---|---|---|
| Card paid | card_clearing | customer_liability (amount) |
| Fee | card_clearing | fee_revenue (fee) |
| EURC sent | eurc_in_transit | card_clearing (amount) |
| Paid out | customer_liability | eurc_in_transit (amount) |
| Refund | reverses every line above | |

At the end of a transfer, only the fee remains: fee_revenue −€3, card_clearing +€3 (settled by the on-ramp later).

## Why the AI doesn't decide

The model only fills an `Intent` (amount, recipient, phone, currency, intent type). Code checks it and decides the next step, computes the price and creates payment links. So a confused model can't change an amount or send money. Button taps skip the model entirely.

## Security notes for production

- Verify the WhatsApp webhook signature (`X-Hub-Signature-256`) before trusting a message. Not done in the demo.
- Rate-limit the payment and recipient endpoints.
- Payment links should be single-use and tied to the sender's phone.
- Recipient card numbers are tokenised by the payout partner; OnTetri stores only the masked number.
- Personal data stays in the EU; keep AML records 5 years.
