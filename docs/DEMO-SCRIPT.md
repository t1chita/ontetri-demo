# 2-minute demo script (real WhatsApp)

The demo now runs on real WhatsApp (Meta test number +1 555 150 4423), real Stripe test payments and live prices.
Use two phones: **your phone = Nana** (sender), **second phone = the recipient**. Both must be on the test number's
allowed list in Meta, and the recipient phone must have written to the bot in the last 24 hours (send "გამარჯობა").

## Before going on stage

1. Server and tunnel (or the permanent host) are running; `/healthz` shows `{"ok":true}`.
2. Open on the laptop: WhatsApp Web (your phone) next to `/admin` (the money path and the unit-economics table).
3. From the recipient phone, send "გამარჯობა" to the bot (opens the 24-hour window).
4. From your phone, send "თავიდან" so the chat starts clean.
5. Have the screenshots of Ria's WhatsApp bot failing on "59 - Georgia" ready.

## The story

**0:00 Problem (20s).** "162,000 Georgians hold EU residence permits; Italy alone 37,770. Many more have no papers.
Every month about $130M goes home from the EU. Nana, 52, a carer in Bologna, spends her free Sunday in a queue at a
transfer shop."

**0:20 Ria's bot (15s).** Screenshots: Ria's WhatsApp bot is US-only and breaks on its own "59 - Georgia" menu.

**0:35 OnTetri live (60s).** On your phone (shown through WhatsApp Web):
1. `59 - Georgia`: the bot understands the country and asks how much.
2. `1600 ლარი გოჩა ბაინდურაძეს`: lari amount, full name. It asks only for the phone number.
3. The recipient's number. The bot shows the price: the recipient gets exactly 1 600 ₾ at the NBG rate with no
   markup, and what Nana pays in euros. Tap **დადასტურება**.
4. Tap **გადახდა** → Stripe checkout → test card `4000 0027 6000 3184`, any future date, any CVC → the bank
   confirmation screen (EU strong customer authentication) → paid.
5. Switch to `/admin`: card paid → EURC on Solana → Georgian exchange, with the real Stripe fee and live prices.
6. Recipient phone: **ბარათის დამატება** → card `4242 4242 4242 4242` → "გადმოგერიცხათ" → **მივიღე**. Nana's phone
   gets "✓ ... დაადასტურა".

**1:35 Why it works (25s).** "Euros become EURC on Solana: settlement in seconds for a fraction of a cent. A licensed
EU partner takes the card, an NBG-registered Georgian exchange pays out. Next time Nana types `იგივე` and pays with one
tap."

## What not to claim on stage

- **Price.** The fee is 1.5% by bank transfer and 2.5% by card. On €300 that leaves about €1.47 (bank) or €1.13 (card)
  after the measured Stripe fee and an assumed 0.5% exchange spread; the spread is still an estimate, so say so.
- **Licences and partners.** Say "will work with" a licensed EU partner and an NBG-registered exchange; none is signed.
- **Real transfers.** Everything is test mode; no real money moves.

## If something goes wrong

- Bot silent: check the server log for `[delivery] failed`. Code 131047 = the recipient hasn't written in 24 hours;
  401/190 = WhatsApp token problem.
- Wrong turn in the chat: type `თავიდან` or `გააუქმე` and start again.
- No internet on stage: run locally, open `/simulator` (password = `ADMIN_PASSWORD` if set) and show the same flow
  on the two simulated phones.
