# Hosting the demo at a permanent address

Today the demo runs on the Mac behind a Cloudflare quick tunnel. Every restart gives a new tunnel URL, so the
WhatsApp webhook, the privacy link in Meta and `PUBLIC_URL` have to be changed by hand. A small always-on host fixes
that and also unlocks the Stripe webhook and Apple Pay (both need a stable domain).

Nothing here has been deployed. These are the steps for when you decide to do it.

## What is in the repo

| File | Purpose |
| --- | --- |
| `Dockerfile` | Builds the server (Node 22, runs `npm start`), keeps data in `/data` |
| `railway.json` | Railway settings: build from the Dockerfile, health check on `/healthz` |
| `src/auth.ts` | Password on `/simulator`, `/admin` and their APIs when `ADMIN_PASSWORD` is set |

`/pay/...`, `/r/...`, `/privacy`, `/healthz` and both webhooks stay public, because senders, recipients, Meta and
Stripe need them.

## Steps (Railway; Render or Fly.io work the same way)

1. Railway → New project → Deploy from GitHub repo → `t1chita/ontetri-demo`. It finds `railway.json` and the Dockerfile.
2. Add a **volume** mounted at `/data`, so orders, chats and the ledger survive redeploys.
3. Settings → Networking → **Generate domain** (or add your own, e.g. `pay.ontetri.ai`). Copy the URL.
4. Variables: copy them from your Mac's `demo/.env`, then change these:
   - `PUBLIC_URL` = the new https URL (no trailing slash)
   - `ADMIN_PASSWORD` = a password of your choice (the browser asks for it on `/admin` and `/simulator`)
   - leave `PORT` unset (Railway sets it)
5. Deploy and open `<URL>/healthz`. It should show `{"ok":true}`.
6. Point the outside services at the new URL, once:
   - **Meta WhatsApp webhook:** `<URL>/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`. Because the test
     WhatsApp account uses a callback override, also update it with one API call (`POST /<WABA id>/subscribed_apps`
     with `override_callback_uri` and `verify_token`).
   - **Meta app → Basic settings:** privacy policy and data deletion URL = `<URL>/privacy`.
   - **Stripe → Developers → Webhooks:** add `<URL>/webhooks/stripe` for `payment_intent.succeeded` and
     `payment_intent.payment_failed`; put its signing secret in `STRIPE_WEBHOOK_SECRET`.
   - **Apple Pay (optional):** Stripe → Settings → Payment method domains → add the domain.
7. Stop the tunnel on the Mac so two servers don't answer the same WhatsApp number.

## Good to know

- **Solana devnet:** the wallet and test token live in `.data/solana.json` on the Mac. Copy that file into the
  volume (`/data/solana.json`) or keep `SOLANA_MODE=simulated` on the host.
- **Cost:** a demo this size fits a hobby plan (a few dollars a month). Check the current price before deploying.
- **Secrets** go only into the host's variables screen, never into the repo.
