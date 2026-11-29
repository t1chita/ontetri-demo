# Your tasks, in order

The demo runs today with nothing from you (simulator + rule parser + simulated Solana). Each task below turns one simulated part into a real one. Times are rough.

## 1. Run it on your Mac (10 min)

```bash
cd ~/Documents/ontetri.ai/demo
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000/simulator and follow the "Try" line in `README.md`. Run `npm test` once: 61 tests should pass.

**Done when:** you've sent €300 from Nana to Ana and seen it confirmed on http://localhost:3000/admin.

## 2. AI key: Groq or Claude (10 min)

The bot works without any key (built-in rule parser). A key lets it understand messy messages. Pick one:

**Groq (cheapest):**
1. Go to https://console.groq.com/keys → sign in → **Create API key**.
2. In `.env`: `GROQ_API_KEY=gsk_...` and `LLM_PROVIDER=groq`. Optional: `GROQ_MODEL=` to try another model (default `openai/gpt-oss-120b`).
3. Restart `npm run dev`. The startup log and admin screen should show `LLM: groq (openai/gpt-oss-120b)`.

**Claude (best Georgian):**
1. Go to https://console.anthropic.com → **API keys** → **Create key**, add a little credit.
2. In `.env`: `ANTHROPIC_API_KEY=sk-ant-...` and `LLM_PROVIDER=claude`. `CLAUDE_MODEL=claude-haiku-5-5` is the cheap option; `claude-opus-5-5` the strongest.
3. Restart `npm run dev`. The log should show `LLM: claude (<model>)`.

Leave `LLM_PROVIDER` empty to choose automatically (Groq → Claude → rules). Any AI error falls back to the rule parser.

4. Test messages the rule parser can't handle: `gamarjoba, minda gavugzavno sami asi evro chems qalishvils anas`, `სამასი ანასთვის`, `იგივე, ოღონდ 200`.

**Done when:** those messages produce the right price.

## 3. WhatsApp test number (30–60 min)

1. Go to https://developers.facebook.com → **My Apps** → **Create app** → type **Business** → add the **WhatsApp** product.
2. In **WhatsApp → API Setup** you get a free test number. Copy the **Phone number ID** and the **Temporary access token** (expires in 24h).
3. Under **To**, add the phones that will receive messages: your phone (as Nana) and a second phone (as Ana). Test numbers can message only up to 5 verified numbers.
4. In `.env`:
   ```
   WHATSAPP_ENABLED=true
   WHATSAPP_TOKEN=<temporary token>
   WHATSAPP_PHONE_NUMBER_ID=<phone number id>
   WHATSAPP_VERIFY_TOKEN=<any secret word>
   PUBLIC_URL=<your tunnel URL, next step>
   ```
5. Expose your laptop: `brew install cloudflared` then `cloudflared tunnel --url http://localhost:3000`. Copy the `https://….trycloudflare.com` URL into `PUBLIC_URL` and restart.
6. In **WhatsApp → Configuration → Webhook**: callback URL `<PUBLIC_URL>/webhooks/whatsapp`, verify token = your secret word. Subscribe to **messages**.
7. From your phone, message the test number: `გამარჯობა`.

**Done when:** your real WhatsApp gets OnTetri's reply with buttons. For demo day, create a permanent token (System User in Business Settings) so it doesn't expire mid-pitch.


## 4. Stripe test payments (15 min)

The pay page works without Stripe (simulated card form). With Stripe test keys it takes real test payments: Stripe's card form, Apple Pay / Google Pay, 3-D Secure, and a saved card for one-tap repeat. No real money moves; live keys are refused.

1. https://dashboard.stripe.com → create an account → stay in **Test mode** → **Developers → API keys**.
2. In `.env`: `STRIPE_PUBLISHABLE_KEY=pk_test_...` and `STRIPE_SECRET_KEY=sk_test_...`. Restart `npm run dev`.
3. Optional webhook: **Developers → Webhooks → Add endpoint** `<PUBLIC_URL>/webhooks/stripe`, event `payment_intent.succeeded`, then put the signing secret in `.env` as `STRIPE_WEBHOOK_SECRET=whsec_...`. Without it the server checks each payment with Stripe when the page returns. A quick-tunnel URL changes on restart, so update the endpoint then.
4. In **Settings → Payment methods** turn off methods you don't want on the page (e.g. Bancontact); keep Cards, Apple Pay, Google Pay.
5. Test cards (any future expiry, any CVC):
   - `4242 4242 4242 4242` pays
   - `4000 0027 6000 3184` asks for 3-D Secure (approve in the popup)
   - `4000 0000 0000 0002` is declined, `4000 0000 0000 9995` insufficient funds
6. Apple Pay only shows on a verified, stable domain (not on a quick tunnel). Google Pay shows in Chrome with a saved card.

**Done when:** a payment shows as succeeded in the Stripe dashboard and the order moves paid → on_chain → exchanged on http://localhost:3000/admin.

## 5. Solana devnet (10 min)

```bash
npm run solana:setup
```

Solana's faucet no longer gives test SOL to scripts. Open https://faucet.solana.com, sign in with GitHub, request devnet SOL for the company wallet `E5C7qRPybctQJZT3ZzyQG3XCLnaYk5sVaCzWAB9AuQxs` (printed by the script), and run the script again. Then set `SOLANA_MODE=devnet` in `.env` and restart.

**Done when:** the admin screen shows a **view on Solana Explorer** link that opens a real devnet transaction.

## 6. GitHub repo (done)

Private repo: https://github.com/t1chita/ontetri-demo. New work arrives as pull requests.

## 7. Before the pitch

- Take fresh screenshots of Ria's WhatsApp bot failing on "59 - Georgia".
- Rehearse `docs/DEMO-SCRIPT.md` twice with a timer.
- Record a backup screen video of the full flow in case the Wi-Fi fails.
- Host it at a permanent address so links stop changing: follow `docs/HOSTING.md` (needs your OK and a hosting account).
- Submit the Georgian WhatsApp templates in `docs/WHATSAPP-TEMPLATES.md` once the domain is fixed.

## 7b. Decisions only you can make

- **Fee.** Decided 29 Nov: 1.5% by bank transfer, 2.5% by card (was 1% / 2%, which lost money at demo costs). Still open: a written exchange quote to confirm the 0.5% spread assumption.
- **Stripe account country.** The test account settles in Swiss francs, which made the test fee 5.4%. A real account must be EU with EUR settlement.

## 8. In parallel (business)

- Message the shortlisted Georgian exchanges (Whitebit Georgia, Cryptal, GECRYPTO) with the four questions: EURC/USDC on Solana? Automatic lari payout to BOG/TBC? Fee on €300? Business API?
- Book a fintech lawyer (Italy + Georgia) for the "can OnTetri run without its own license" question.

## Known gaps (fine for a demo, needed before real money)

- WhatsApp webhook signature check (`X-Hub-Signature-256`)
- Set `ADMIN_PASSWORD` on any public host (protects `/simulator` and `/admin`)
- Real ID check (Sumsub/Veriff) and AML screening
- On-ramp partner's hosted card form instead of the test form
- Postgres instead of the JSON file in `.data/`
- Voice notes (speech to text) — planned after text works
