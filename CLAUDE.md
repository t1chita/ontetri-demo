# CLAUDE.md — OnTetri demo code

Read `README.md` and `docs/ARCHITECTURE.md` first. Product context lives one level up in `../CLAUDE.md` and `../docs/`.

## Rules for this code

- **Money is integer cents.** Never use floats for amounts. Helpers in `src/domain/money.ts`.
- **Every money movement goes through the ledger** (`src/domain/ledger.ts`) as a debit and a credit. `store.ledger.isBalanced()` must stay true; tests check it.
- **Order status only changes through `transition()`** (`src/domain/order.ts`), which enforces allowed steps and records an event for the admin screen.
- **The AI only understands; code decides.** `src/agent/` turns a message into an `Intent`. `src/conversation.ts` decides what to ask or do next. Don't let the model write prices, amounts or payment links.
- **Never ask for card numbers in chat.** Sender card goes on `/pay/:id`, recipient card on `/r/:token`.
- **All user-facing text is Georgian** and lives in `src/copy.ts`. Decline names only through `src/names.ts` (`gen`, `dat`, `forName`, `erg`); never hand-write an ending onto a name. Latin-script names get a hyphen ("Ana-ს").
- **No emojis in copy or UI;** use plain glyphs (• ✓ →) in chat and inline line icons (Lucide style, `.ico` in `public/styles.css`) on web pages.
- **Transfer limits are code, not AI:** `MAX_TRANSFER_EUR` (default 1000) and `MIN_TRANSFER_EUR` (default 10), checked in `conversation.ts`.
- The sender gives only the recipient's name and phone. The recipient adds their own card/IBAN.
- Lari conversion uses the NBG official rate with no margin. Euro payout means no conversion.
- **Price:** bank transfer `FEE_PERCENT` (default 1.5, min €1); card pays `CARD_EXTRA_PERCENT` (default 1) on top, so 2.5%. Helpers `cardExtraCents` / `cardTotalCents` in `src/domain/fees.ts`. The card extra is booked to `fee_revenue` in the ledger.
- **Circle runs only with a sandbox key** (`SAND_...`); live keys are refused. Never move real money from this demo.
- **Never commit keys.** They live only in `.env` (local) and Railway variables.
- Default Claude model is `claude-opus-5-5` (set `CLAUDE_MODEL` to change).

## Layout

```
src/
  server.ts          HTTP routes: pages, simulator API, payment, recipient card, admin, WhatsApp webhook
  conversation.ts    chat state machine (what to ask next)
  pipeline.ts        after payment: Solana transfer -> exchange -> payout
  copy.ts            Georgian chat text
  agent/             LLM extraction: Groq (groq.ts) or Claude (claude.ts), shared prompt (prompt.ts), offline rule parser (rules.ts)
  domain/            money, fees/quotes, orders, ledger, store
  chain/             circle.ts (EURC mint, sandbox) + solana.ts (devnet or simulated transfer)
  payments/          service.ts (mark paid), stripe.ts (bank transfer + card, test mode), tink.ts (pay by bank, sandbox)
  partners/          simulated Georgian exchange + payout
  channels/          bus (simulator + live events), WhatsApp Cloud API
  rates/nbg.ts       NBG official EUR/GEL rate
  support/           operator hand-off, photos (images.ts), voice notes (voice.ts), web inbox (inbox.ts), quality numbers (metrics.ts)
public/              simulator, payment page, recipient page, admin, operator inbox, chat quality (plain HTML, no build step)
scripts/solana-setup.ts   creates devnet wallet + test euro token
tests/               vitest
website/             Lovable website (TanStack Start + Supabase), excluded from backend tests and Docker. Don't change its design or UX flow
project/             snapshot of the planning folder (docs, FigJam content, market data, business plan, old site); excluded from tests and Docker
```

## Commands

`npm run dev` · `npm test` · `npm run typecheck` · `npm run solana:setup`

Deploy: `railway up` from the Mac (Railway has no GitHub access). Live at https://ontetri-production.up.railway.app.
