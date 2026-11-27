# 2-minute demo script

Setup before going on stage:
1. `npm run dev` (with `ANTHROPIC_API_KEY` and `SOLANA_MODE=devnet` if you have them).
2. Open three browser tabs: `/simulator`, `/admin`, and keep a tab ready for the payment page.
3. Click **Reset demo** in the simulator.
4. Have your screenshots of Ria's WhatsApp bot ready (it says "Something went wrong" to "59 - Georgia").

## The story (say this)

**0:00 – Problem (20s).** "160,000 Georgians live legally in the EU, and many more without papers. Every month they send $130M home. Nana is a 52-year-old carer in Bologna. Today she spends her one free Sunday in a queue at a Ria shop and pays about 2%."

**0:20 – Ria's bot (15s).** Show the screenshots: "Ria has a WhatsApp bot, but only in the US, and it breaks on its own menu: '59 - Georgia' → 'Something went wrong'."

**0:35 – OnTetri live (60s).** In Nana's phone:
1. Type `59 - Georgia`. OnTetri understands and asks how much.
2. Type `300 ევრო ანას`. It asks for Ana's phone only (no card number, no IBAN).
3. Type `599 12 34 56`. **Ana's phone lights up** with an invite to add her own card.
4. Tap **ლარი ₾**. Show the price: €3 fee, NBG official rate, no hidden margin, Ana gets 930 ₾.
5. Tap **✅ დადასტურება** → open the payment link → name + photo → card `4242 4242 4242 4242`.
6. Switch to `/admin`: the order moves through **Card paid → EURC on Solana → Georgian exchange**. If on devnet, click **view on Solana Explorer**: a real on-chain transfer.
7. In Ana's phone, open **ბარათის დამატება**, enter `4242 4242 4242 4242`. The money lands; Ana taps **მივიღე ✅**; Nana gets the confirmation.

**1:35 – Why it works (25s).** "Under the hood the euros become EURC on Solana: settlement in seconds for under a cent. A licensed EU partner takes the card, an NBG-registered Georgian exchange pays out in lari. Our fee is 1%, half of Ria's. Next time Nana just types `იგივე`."

## If something goes wrong

- No internet: keep `SOLANA_MODE=simulated` and no API key. Everything still works with the rule parser.
- Devnet slow: the admin screen shows "Sent on Solana" when it confirms; keep talking.
- Wrong turn in the chat: type `გააუქმე` (cancel) and start again, or click **Reset demo**.
