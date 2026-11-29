# OnTetri demo

A working demo of OnTetri: Georgians in Italy and Greece send money home from a WhatsApp chat, pay by card on a secure page, and the money moves as a euro stablecoin on Solana before landing on the recipient's BOG or TBC card. Users only ever see euros in and lari (or euros) out.

This is the hackathon build. Real partners are simulated; the chat, prices, ledger, order flow and Solana transfer are real code.

## What works

| Part | Status |
|---|---|
| Chat in Georgian (also Latin-letter Georgian and English) | Works. Uses Groq or Claude when a key is set (`LLM_PROVIDER`), a built-in rule parser otherwise |
| Understands context: "300 ევრო ანას", "59 - Georgia", "იგივე", phone numbers | Works |
| Sender gives only recipient's name + phone; recipient adds their own card/IBAN | Works |
| Price: 1.5% fee by bank transfer, 2.5% by card (min €1), NBG official rate with no margin, or euros with no conversion | Works (NBG API, offline fallback rate) |
| Payment page: one-time ID check, test card, saved card | Simulated ID check and card |
| Solana: test euro token (6 decimals like EURC) sent from OnTetri wallet to exchange wallet | Works on devnet after `npm run solana:setup`; `simulated` mode offline |
| Georgian exchange + payout to card | Simulated |
| Recipient taps "მივიღე", sender sees confirmation | Works |
| Behind-the-scenes screen: order timeline + double-entry ledger | Works |
| WhatsApp Cloud API (webhook + sending, reply buttons) | Code ready, needs your Meta test number |

## Run it

Needs Node 20+.

```bash
npm install
cp .env.example .env      # defaults work offline
npm run dev
```

Open:
- http://localhost:3000/simulator — two phones side by side: Nana (sender) and Ana (recipient)
- http://localhost:3000/admin — what happens behind the scenes

Try in Nana's phone: `გამარჯობა` → `300 ევრო ანას` → `599 12 34 56` → tap **ლარი ₾** → tap **✅ დადასტურება** → open the payment link → any name + any photo → card `4242 4242 4242 4242`. Then open Ana's "ბარათის დამატება" link, enter `4242 4242 4242 4242`, and tap **მივიღე ✅** in Ana's phone.

Full demo script: [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md).

## Turn on the real parts

| What | How |
|---|---|
| AI chat (Groq or Claude) | Put `GROQ_API_KEY=...` or `ANTHROPIC_API_KEY=...` in `.env`, optionally `LLM_PROVIDER=groq\|claude\|rules`, and restart. See [docs/YOUR-TASKS.md](docs/YOUR-TASKS.md), step 2 |
| Reading photos | Works when `GROQ_API_KEY` is set (model `GROQ_VISION_MODEL`), with Claude as backup when `ANTHROPIC_API_KEY` is set. Without either, the bot asks the customer to type what the screen says. Payment-error screenshots, receipts, recipient details and operator hand-over are covered; a photo never marks a transfer paid. |
| Card payments (Stripe test mode) | Put `STRIPE_PUBLISHABLE_KEY` / `STRIPE_SECRET_KEY` (test keys) in `.env` and restart. Without them the pay page uses a simulated card form. See [docs/YOUR-TASKS.md](docs/YOUR-TASKS.md), step 4 |
| Real Solana devnet transfer | `npm run solana:setup`, then `SOLANA_MODE=devnet` in `.env` |
| Real WhatsApp | See [docs/YOUR-TASKS.md](docs/YOUR-TASKS.md), step 3 |

## Tests

```bash
npm test          # 25 tests: fees, LLM provider choice, ledger, order states, Georgian parsing, full transfer flow
npm run typecheck
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the pieces fit, what's real vs simulated, what changes for production
- [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) — the 2-minute pitch demo, step by step
- [docs/YOUR-TASKS.md](docs/YOUR-TASKS.md) — what you need to do next, in order
- [CLAUDE.md](CLAUDE.md) — context for any Claude session working on this code
