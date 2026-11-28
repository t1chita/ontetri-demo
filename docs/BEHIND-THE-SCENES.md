# Behind the scenes: one transfer from "გამარჯობა" to "მივიღე"

A real run on the hosted demo (https://ontetri-production.up.railway.app), 28 November 2026, 15:25 Tbilisi time.
Nana (sender, simulator, Bologna) sends €300 to Ana (recipient, Kutaisi). Everything below is copied from the
server log, the order's event history and the ledger of that run (order `ord_88f91d3017`). Total time: about 45 seconds.

Video of the same run: [`ontetri-behind-the-scenes.mp4`](ontetri-behind-the-scenes.mp4) (left: the chat; right: the
operator screen, swapping to the payment page and the recipient page while they're used).

---

## 1. "გამარჯობა" → the AI reads it

Every message goes through `src/agent/`: the model (Groq, `openai/gpt-oss-120b`) only **understands** the message and
returns a small JSON "intent". It never writes prices, amounts or links. Code (`src/conversation.ts`) decides what to
ask next. Button taps (`btn_gel`, `btn_confirm`) skip the model and use the rule parser.

Server log (Railway → Deploy logs):

```
15:25:17 [groq]  +393331234567: "გამარჯობა"      -> greeting {}
15:25:19 [groq]  +393331234567: "300 ევრო ანას"  -> send_money { amount_eur: 300, recipient_name: 'ანა' }
15:25:22 [groq]  +393331234567: "599 12 34 56"   -> give_recipient_phone { recipient_phone: '+995599123456' }
15:25:24 [rules] +393331234567: "btn_gel"        -> choose_currency { payout_currency: 'GEL' }
15:25:25 [rules] +393331234567: "btn_confirm"    -> confirm {}
```

What code does with those intents:
- checks the limits (€10–€1000), declines Ana's name correctly ("ანასთვის", "ანას"), adds an example hint under each question
- fetches the **NBG official rate** (2.8406), builds the quote: €300 + €3 fee (1%) = €303, Ana gets **852.18 ₾**, locked for 10 minutes
- on "Confirm", creates the order and a **one-time payment link** (32-character token, valid 30 minutes)

Order event: `15:25:25 awaiting_payment · Sender confirmed the price in chat`

## 2. The payment page

`/pay/<token>` shows the price, the rate, a 10-minute countdown and three ways to pay:
**bank transfer** (default: personal IBAN via Stripe test mode, or pay-by-bank via Tink), or **card** (Stripe, with 3-D Secure,
Apple Pay / Google Pay). First time only: a simulated ID check.

In this run Nana paid by **SEPA bank transfer** (Stripe sandbox, Italian account, NL virtual IBAN).
The server never trusts the page: it asks Stripe directly whether the money arrived and whether the amount is exactly €303.

```
15:25:46 [payment] ord_88f91d3017 paid: Stripe test payment, SEPA bank transfer (pi_3Ugjl2D4i7bXzZm11mJkYaXt)
```
Order event: `15:25:39 paid`. Chat: "✓ გადახდა მიღებულია. ფული გზაშია — წუთებში ჩაირიცხება."

## 3. The money moves (background pipeline, `src/pipeline.ts`)

| Time | Step | What happened |
|---|---|---|
| 15:25:48 | **EUR → EURC** | Circle (sandbox) minted **300.00 EURC** from OnTetri's Circle balance (transfer `6ddad497-…`). Peg check: Kraken EURC/EUR 0.9999 / 1.0000 |
| 15:25:48 | **Solana** | Circle sent the EURC to the Georgian exchange's wallet on Solana devnet, a few seconds, network fee paid by Circle. [Explorer](https://explorer.solana.com/tx/UPh24eBWCeypgQAewcbATZ1EAWu6LYzKdS1e3gNTXpE75hPUerViAYi4WDTGHpEWYSMpct8TBCf85n7BEJvMAww?cluster=devnet) |
| 15:25:49 | **EURC → GEL** | The exchange (simulated, live prices) sold 300 EURC at 2.8264 GEL (NBG 2.8406 minus 0.5% spread; market EURC/GEL 2.83). OnTetri covers €1.51 so Ana gets exactly 852.18 ₾ |
| 15:25:49 | **Waiting** | Ana hasn't added a card yet → she gets a WhatsApp message with "ბარათის დამატება" |
| 15:25:55 | **Payout** | Ana added her card on `/r/<token>` → paid to BOG/TBC card •••• 4242 (ref PAYOUT-BCF8A0). Ana: "გადმოგერიცხათ 852.18 ₾" |
| 15:26:00 | **Confirmed** | Ana tapped "მივიღე" → Nana: "✓ ანამ დაადასტურა" |

```
15:26:00 [rules] +995599123456: "btn_received" -> received {}
```

## 4. The ledger (every cent, double entry, `src/domain/ledger.ts`)

| # | Entry | Debit → Credit | Amount |
|---|---|---|---|
| 16 | Payment received | card_clearing → customer_liability | €300.00 |
| 17 | OnTetri fee | card_clearing → fee_revenue | €3.00 |
| 18 | EURC sent to exchange | eurc_in_transit → card_clearing | €300.00 |
| 19 | Payment processing (Stripe, real fee) | processing_costs → card_clearing | €1.52 |
| 20 | Exchange spread vs NBG rate | processing_costs → card_clearing | €1.51 |
| 21 | Paid out to recipient | customer_liability → eurc_in_transit | €300.00 |

Unit economics of this transfer: fee €3.00 − Stripe bank transfer €1.52 − spread €1.51 = **−€0.03** (break-even).
With a partner's cheaper collection or a 0.2% spread it turns positive (see `docs/ARCHITECTURE.md`).

## 5. Where every log lives

| What | Where |
|---|---|
| AI parsing, payments, errors | **Railway** → project `ontetri-demo` → service `ontetri` → Deploy logs (lines `[groq]`, `[rules]`, `[payment]`, `[delivery]`, `[webhook]`) |
| Order timeline, unit economics, ledger, live prices | **Operator screen** `/admin` (password: `ADMIN_PASSWORD` in Railway variables) |
| Chat (both sides) | `/simulator` (same password) or real WhatsApp |
| Card / bank payments | **Stripe dashboard** (test mode) → Transactions; each payment shows "OnTetri transfer ord_…" |
| EURC minting and transfers | **Circle sandbox** console → transfers (id in the order event) |
| On-chain transfer | **Solana Explorer** (devnet) link in the order event |
| WhatsApp delivery (sent / delivered / read / failed) | Railway logs, lines `[delivery]`; Meta → WhatsApp Manager |
| Pay by bank | **Tink Console** → payments |
| Stored data | Railway volume `/data/store.json` (orders, chats, ledger) |

Note on the simulator: Nana and Ana are demo phone numbers. Their messages stay in the simulator (since 28 Nov the
server no longer tries to send them to real WhatsApp, which used to fill the log with "not in allowed list" errors).
Real users on WhatsApp go through the same code.
