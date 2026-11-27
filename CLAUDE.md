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
  chain/solana.ts    devnet or simulated token transfer
  partners/          simulated Georgian exchange + payout, card/IBAN validation
  channels/          bus (simulator + live events), WhatsApp Cloud API
  rates/nbg.ts       NBG official EUR/GEL rate
public/              simulator, payment page, recipient page, admin (plain HTML, no build step)
scripts/solana-setup.ts   creates devnet wallet + test euro token
tests/               vitest
```

## Commands

`npm run dev` · `npm test` · `npm run typecheck` · `npm run solana:setup`
