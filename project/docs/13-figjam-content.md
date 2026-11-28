# 13 — FigJam board content: users, foreground/background, flow comparison

Ready to place on the FigJam board. Each `##` is one section (frame); each bullet is one sticky or shape.
Up to date as of 28 November 2026, evening (prices: bank transfer 1%, card 2%; card provider today Stripe test, planned Adyen; ID check planned Sumsub).
Facts about competitors are kept general (how their flows work), not prices; prices are in `10-competitor-quotes.md`.

---

## A. Potential users

### Primary: senders in Italy
- **Carer (badante), 45–60, woman.** Lives with the family she works for. Free time: half a day a week. Android phone, WhatsApp every day, Postepay card topped up with cash. Sends €200–400 monthly to children or parents. Pain: queue at the Ria/Intelexpress office on her one free afternoon, code dictated by phone.
- **Cleaner or hotel worker, 30–45.** Bank account (often Poste Italiane or an online bank), uses apps but not finance apps. Sends €100–300, sometimes twice a month. Pain: confusing fees and exchange rates, doesn't know how much arrives.
- **Builder or driver, 30–50, man.** Cash wages, fewer bank habits. Sends larger sums less often (€500–1000). Pain: carrying cash to an agent, opening hours.
- **Student or young professional, 20–30.** Has Revolut/Wise, but helps parents send money. Pain: setting it up for the parents; parents won't install a new app.

### Recipients in Georgia
- **Parent or grandparent, 55–75.** TBC or Bank of Georgia card for a pension. Pain: travelling to a branch with ID and a code.
- **Adult child or spouse, 20–45.** Has a banking app. Pain: waiting for the code, cash pickup.

### Later markets
- Georgians in Greece and Cyprus (same EU rules, passporting).
- Georgians in Germany, Spain, the US (bigger, different partners).

### What they all want
- Send from WhatsApp, in Georgian, without visiting an office.
- Know exactly how many lari arrive before paying.
- Money straight to the card, no code, and a message when it arrives.

---

## B. Foreground and background (one transfer, €300 → lari)

Two swimlanes. Top lane = what people see (foreground). Bottom lane = what runs behind (background). Arrows show which foreground step triggers which background step.

### Foreground (sender and recipient see this)
1. Sender writes on WhatsApp: "300 ევრო გოჩას"
2. Bot asks for Gocha's phone (with an example hint)
3. Bot asks: lari or euros (buttons)
4. Bot shows the price: €300 + €3 fee = €303 by bank transfer, "ბარათით: €306.00 (+1%)", rate, "გოჩა მიიღებს 852.18 ₾", buttons Confirm / Cancel
5. Sender taps Confirm and gets a "Pay" button
6. Payment page: first time only, ID check; then bank transfer (default, €303) or card / Apple Pay / Google Pay (€306)
7. Chat: "✓ გადახდა მიღებულია"
8. Recipient gets a WhatsApp message with an "Add card" button and adds their card or IBAN once
9. Recipient: "გადმოგერიცხათ 852.18 ₾" with a "მივიღე" button
10. Sender: "✓ გოჩამ დაადასტურა"
11. Next time: "იგივე" → confirm → one-tap payment with the saved card

### Background (systems)
- **Understanding:** Groq/Claude reads the message (amount, name, phone); rules parser as fallback; code checks limits (€10–1000)
- **Price:** NBG official rate (live), fee 1% by bank transfer (min €1), card +1% (2% total), quote locked for 10 minutes
- **ID check (first time):** simulated in the demo; planned: Sumsub verification link sent inside WhatsApp (passport + selfie + AML screening), unless the licensed partner does KYC itself
- **Payment link:** one-time token, expires in 30 minutes
- **Collect money:** licensed partner's checkout (demo: Stripe test mode: SEPA bank transfer to a virtual IBAN, or card with 3-D Secure; or Tink pay-by-bank). Planned for production: SEPA Instant to the partner's IBAN or pay-by-bank; cards through Adyen (interchange++)
- **Verify payment:** the server asks the provider directly (webhook or API), never trusts the page
- **Ledger:** double entry, every cent booked (card clearing, customer liability, fee, costs)
- **EUR → EURC:** Circle Mint (demo: Circle sandbox)
- **Move value:** Solana (demo: devnet), fee ≈ €0.0003, seconds
- **Convert:** Georgian exchange (NBG-registered VASP) EURC → GEL (demo: simulated with live market prices)
- **Pay out:** bank transfer to TBC/BoG card or IBAN (demo: simulated)
- **Notify:** WhatsApp Cloud API messages, delivery receipts
- **Watch:** admin page with order timeline, unit economics, live prices

---

## C. Flow comparison: sending €300 to a parent in Georgia

Four columns, same row height per step, so the difference in number of steps is visible.

### OnTetri (WhatsApp)
1. Open WhatsApp (already installed)
2. Write "300 ევრო დედას" (or a voice note)
3. Give the recipient's phone (first time only)
4. Choose lari or euros
5. See exactly how many lari arrive; tap Confirm
6. Pay on the secure page: bank transfer (1%) or card (2%) (first time: quick ID check)
7. Done. Family gets a WhatsApp message and adds their card once; money goes to the card
- **Repeat:** "იგივე" → Confirm → one tap
- **Sender needs:** WhatsApp and a card or bank account
- **Recipient needs:** a Georgian bank card or IBAN; no code, no branch
- **Where:** anywhere, any time

### Wise / Revolut (finance app)
1. Download the app
2. Sign up: email, phone, password
3. Verify identity: ID photo + selfie (wait for approval)
4. Add the recipient: full name, IBAN and bank details (must ask the family for them)
5. Enter the amount; see the fee and rate
6. Pay: bank transfer or card (or from the app balance)
7. Wait for delivery (from minutes to a day or more, depending on the route)
- **Repeat:** open the app, choose the recipient, amount, pay
- **Sender needs:** a smartphone, some confidence with finance apps, English or Italian interface
- **Recipient needs:** the IBAN; usually no notification unless the sender shares a receipt
- **Where:** anywhere, but the setup is the barrier

### Ria / MoneyGram / Western Union / Intelexpress (agent office)
1. Find an agent or office; check opening hours
2. Travel there (often on the one day off) and wait in the queue
3. Show ID; fill in the form (recipient's name exactly as on their ID)
4. Pay in cash (or card)
5. Receive a transfer code (MTCN / PIN)
6. Call the family and dictate the code
7. Recipient goes to a bank branch or agent with ID and the code; cash or deposit
- **Repeat:** the same trip again (their apps exist, but many senders still use the office)
- **Sender needs:** time and travel to the office, cash
- **Recipient needs:** time and travel to a branch, ID, the code
- **Where:** only during office hours

### What OnTetri removes
- No app to install, no branch, no queue, no code to dictate
- Price in lari shown before paying, at the official NBG rate
- Status in the chat at every step; recipient notified on WhatsApp
- Repeat transfer in two taps

---

## D. The euro payout trap (why "send euros, convert later" loses money)

Many senders choose **EUR → EUR**: the family receives euros and converts them to lari later in their banking app.
They lose money twice without noticing.

Real numbers, 28 November 2026 (Bank of Georgia website, updated 14:43; NBG official rate the same day):
- NBG official rate: **1 € = 2.8406 ₾**
- Bank of Georgia **buys** euros at **2.7920** (sells at 2.8720). Converting in the app gives **1.7% less** than the official rate.

€300 example:
- Converted at the NBG rate: **852.18 ₾**
- Received as euros, converted in the BoG app: 300 × 2.7920 = **837.60 ₾**, so **14.58 ₾ (≈ €5) lost** at conversion alone.
- Add the transfer company's own fee for euro payout (e.g. Remitly's fee for EUR→EUR at €300–499.99 is €5.99): the sender pays €305.99, the family ends up with 837.60 ₾, an effective **2.7374 ₾ per euro**, about **3.6% below the official rate**.
- Sending EUR → GEL with a transfer company is often worse: their rate already has the markup inside (Ria 2.6951, Western Union 2.5732, i.e. 5–9% below the official rate; see `10-competitor-quotes.md`).

OnTetri: the family receives lari converted at the **official NBG rate, no markup** (852.18 ₾ for €300, fee shown separately: €3 by bank transfer, €6 by card), so there's no second conversion and no hidden rate. Euro payout is also offered in the bot (the sender picks lari or euros) for families who really want euros, with no conversion and no markup.

Sticky for the board: **"ევროს გაგზავნა და მერე ბანკში გადაცვლა = ორმაგი დანაკარგი. OnTetri: ლარი ეროვნული ბანკის კურსით, ერთი ნაბიჯით."** (Sending euros and converting later = losing twice. OnTetri: lari at the official rate in one step.)

---

## E. App status today (28 November 2026): what is live

| Part | Status | Where |
|---|---|---|
| Website | Live, Georgian/English, live calculator (bank 1% and card 2% totals), waitlist; code in `website/` of the repo | https://ontetri.lovable.app |
| Calculator data | Live NBG rate from our API | https://ontetri-production.up.railway.app/api/public/quote?amount=300 |
| Bot server | Live 24/7 on Railway (no more Mac tunnel) | https://ontetri-production.up.railway.app |
| WhatsApp | Meta test number +1 555 150 4423, app published, replies to 2 allowed phones (+995 597…, +995 568…) | Meta WhatsApp Manager |
| AI | Groq `openai/gpt-oss-120b`, rule parser as backup | Railway logs `[groq]` |
| Prices | Bank transfer 1% (min €1); card +1% = 2%. €300 → €303 by bank, €306 by card; family gets 852.18 ₾ | `/api/public/quote` (`cardTotalEur`) |
| Collect money | Stripe **Italy** test account (EUR): bank transfer (NL IBAN), card with 3-D Secure, Apple/Google Pay. Planned cards: Adyen (not yet: needs a company and a licensed partner) | Stripe dashboard (test) |
| ID check | Simulated. Planned: Sumsub link in WhatsApp; Sumsub offered a 14-day trial with 50 free checks | — |
| Pay by bank | Tink sandbox, Italian demo banks, callback registered | Tink Console |
| EUR → EURC | **Circle sandbox** (real API), €11,000 test balance | Circle sandbox |
| Move value | Solana **devnet** (real network) | Solana Explorer links in /admin |
| EURC → GEL, payout | Simulated with live prices (Kraken, CoinGecko, NBG) | /admin |
| Operator screen | Order timeline, unit economics, ledger, live prices | /admin (password) |
| Code | Private GitHub repo, 75 backend tests | github.com/t1chita/ontetri-demo |

Real Stripe fees (Italy account): bank transfer **€1.52** on €303 (0.5%), card **€4.84** on €306 (1.5% + €0.25).
Unit economics on €300 with an assumed 0.5% exchange spread: bank transfer at 1% ≈ **−€0.02 to −€0.22** (break-even); card at 2% with Stripe ≈ **−€0.34**, with Adyen ≈ **+€1.0 to +€1.6**. Bank transfer turns positive (≈ +€1.85 to +€2.05) with pay-by-bank at €0.20 and a spread ≤0.25%. Details: section I and `14-fee-and-costs.md`.

---

## F. Sources of truth for every number on the website

Collected 28/11/2026. Re-check before the pitch (prices change daily). "Cost" = how much less lari the family gets than at the NBG rate.

| Number on the site | Value | Source of truth | How it was computed |
|---|---|---|---|
| Exchange rate in the calculator | 2.8406 (live) | NBG official rate API: https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/?currencies=EUR (through our `/api/public/quote`) | Fetched live, cached 30 min |
| OnTetri: 852.18 ₾, ~1.0% (bank transfer) | €303 → 852.18 ₾; by card €306 (~2.0%) | Our pricing: fee 1% (min €1), card +1%, NBG rate, no markup (`demo/src/domain/fees.ts`) | 300 × 2.8406; cost = 1 − 852.18 / (paid × 2.8406) |
| Western Union: 771.96 ₾, ~10.9% | rate 2.5732, fee €4.99 | WU Italy converter: https://www.westernunion.com/it/en/currency-converter/eur-to-gel-rate.html | 300 × 2.5732; paid €304.99. Delivery method not confirmed on that page |
| Ria: 788.32 ₾, ~7.5% | rate 2.695106, fee €7.50 (card → bank) | Ria Italy calculator: https://www.riamoneytransfer.com/en-it/send-money-to-georgia/ | (300 − 7.50) × 2.695106; paid €300 |
| Wise (bank transfer): 832.03 ₾, ~2.4% | fee €6.22, mid rate 2.83217 | Wise public price API: https://wise.com/gateway/v1/price?sourceAmount=300&sourceCurrency=EUR&targetCurrency=GEL&profileCountry=IT | Wise's own targetAmount; paid €300 |
| Remitly: 841.62 ₾, ~2.5% | rate 2.8054, fee €3.99 | Remitly Italy → Georgia pricing: https://www.remitly.com/it/en/georgia/pricing | 300 × 2.8054; paid €303.99 (first-transfer promo excluded) |
| "Euro payout trap" | BoG buys EUR at 2.7920 | Bank of Georgia commercial rates (updated 14:43): https://bankofgeorgia.ge/en/currencies | 300 × 2.7920 = 837.60 ₾ vs 852.18 ₾ |
| Italy average remittance cost | 7.04% | World Bank Remittance Prices Worldwide (March 2024 report) | As published (Italy, all corridors) |

Full table and notes: `docs/10-competitor-quotes.md`. MoneyGram and Intelexpress: no public Italy → Georgia price without login or a partner quote.

---

## G. Test plan with real phones (before the pitch)

### What you need
- **Phone A (sender):** +995 597 05 08 97 with WhatsApp
- **Phone B (recipient):** +995 568 76 91 58 with WhatsApp
- A laptop with three tabs: **/admin** (operator screen, password), **Stripe dashboard (test, Italy account)**, **Solana Explorer**
- Test card numbers (no real money): 4242 4242 4242 4242 (normal), 4000 0027 6000 3184 (3-D Secure)

### Where to test: one platform for everything
- Start on the **website** https://ontetri.lovable.app → "სცადეთ დემო" (opens WhatsApp with "გამარჯობა")
- Everything after that runs on **Railway** (https://ontetri-production.up.railway.app): bot, payment page, recipient page, admin
- Watch it live on **/admin**; check payments in **Stripe**, EURC in **Solana Explorer** (link in each order)

### Scenarios (tick each)
1. **First transfer, bank transfer:** A: "გამარჯობა" → "300 ევრო გოჩას" → B's number → ლარი → დადასტურება → pay link → "საბანკო გადარიცხვა" → IBAN shown → "სატესტო: გადარიცხვის იმიტაცია" → page says "გადახდილია". Expect: A gets "✓ გადახდა მიღებულია"; /admin shows Circle EURC + Solana link.
2. **Recipient:** B gets "ბარათის დამატება" (B should write "გამარჯობა" to the bot first, because of Meta's 24-hour rule) → card 4242… → B gets "გადმოგერიცხათ 852.18 ₾" → "მივიღე" → A gets "✓ … დაადასტურა".
3. **Pay by bank (Tink):** new transfer → "გადახდა ბანკის აპით" → Tink Demo Bank → demo user from Tink Console → back to our page, paid.
4. **Card with 3-D Secure:** new transfer → quote shows "ბარათით: €306.00 (+1%)" → "ბარათი" → 4000 0027 6000 3184 → approve the bank screen → paid €306.
5. **Repeat in two taps:** A: "იგივე" → დადასტურება → one-tap "გადახდა •••• 4242".
6. **Lari amount:** A: "1600 ლარი გოჩას" → quote shows exact 1600 ₾ and the euros at the NBG rate.
7. **Limits and mistakes:** "5000 ევრო" (refused, limit message), typos ("300 evor anas"), Russian greeting ("ზდრასტი, 200 ევრო ნინოს"), "გამარჯობა" mid-flow (starts fresh), "გამომიგზავნე ლინკი" (new link).
8. **Website:** calculator changes with the amount and shows both totals (bank / card); KA/EN switch; waitlist form saves; privacy page opens.

### If something fails
- No reply on WhatsApp: check /admin and Railway logs; the Meta token is permanent (system user "ontetri-bot")
- Recipient gets nothing: B must message the bot first (24-hour rule), or a template is sent automatically
- Payment page error: open the link again or write "ლინკი" in the chat for a new one

### Before the pitch
- Record the run (screen + phones) as a backup video
- Re-check the competitor prices on the day (section F links)
- Reset demo data if needed (/simulator → Reset demo)

---

## H. What will give the most confidence in the pitch (my view)

Ranked by how much each convinces judges and investors:

1. **Proof that people want it (biggest gap today).** 10–15 short interviews with Georgians in Italy and real waitlist sign-ups from the website (Facebook groups of Georgians in Italy, community chats). One slide with real quotes and a real sign-up count beats any feature (survey: forms.gle/PiNqPDrMTXHjWMbT8; only 3 answers so far, none from Italy).
2. **A live demo on real phones (already works).** Sender's WhatsApp → payment → recipient's WhatsApp "მივიღე", with /admin showing Circle EURC on Solana in seconds. Keep the backup video ready.
3. **The price story with sources (done).** Families lose 2.4–10.9% today, plus the euro payout trap (−1.7% more). OnTetri: official rate, 1% by bank transfer, 2% by card. Every number on the slide has a source (section F).
4. **Unit economics that close.** Show honestly: card costs 1.5% + €0.25 (Stripe), bank transfer ~0.5%, so the default is bank transfer at 1% and card is 2%; break-even today, positive with partner collection and a ≤0.25% spread; cards via Adyen later. Judges trust founders who know their costs.
5. **The regulatory path.** "OnTetri never holds money: a licensed partner does the regulated part; we are the WhatsApp front end." Name the partner candidates and the status of outreach (quote emails prepared in `11-quote-requests.md` and `17-chatgpt-partner-emails-prompt.md`; Sumsub already replied with pricing and 50 free checks). Show the money chain (section J).
6. **Market size from real data.** NBG remittance data: Italy → Georgia volume per year (our `market-data/` folder), times 1% = the revenue pool.

If you can do only one thing before the pitch: **get 10 real people from the target group to say yes** (interviews or sign-ups). The product already works; evidence of demand is what's missing.

---

## Layout suggestion for the board
- Top: title "OnTetri: who, what happens, and why it's easier", with the date
- Section A on the left (persona cards with a small icon each)
- Section B in the middle (two swimlanes, connectors from each foreground step down to its background step)
- Section C on the right (four columns, steps aligned in rows; highlight OnTetri's column in cyan `#78E5FF`, others grey)
- Sections E (status), F (sources table), G (test plan checklist) and H (pitch focus) in a row below A–D
- Sections I (who takes money, image `assets/money-cuts-300.png`) and J (partners and licences, image `assets/money-chain-partners.png`) as a bottom row
- Section D under C: a small "euro payout trap" calculation (NBG 852.18 ₾ vs bank app 837.60 ₾ for €300) with a red loss label
- Colours: navy `#101B40` headers, glacier `#E5F4FA` backgrounds, deep blue `#135C91` connectors

---

## I. €300 end to end: who takes money at each step 

Ready-made image to drop on the board: `docs/assets/money-cuts-300.png` (source `money-cuts-300.html`). Colour of each card's edge: green = measured, yellow = estimate, red = unknown (needs a quote), grey = free.

| Step | Who cuts | How much (on €300) | How we know | If unknown, how we learn |
|---|---|---|---|---|
| 1. "300 ევრო გოჩას" on WhatsApp | Meta | €0 | Sender writes first; replies within 24 h are free | Meta pricing page / WhatsApp Manager billing |
| 1. AI reads the message | Groq | ≈ €0.0001 | Token price × tokens per message (estimate) | Groq usage dashboard after 100 real chats |
| 2. Price shown (852.18 ₾, fee €3) | NBG rate | €0 | Free public NBG API, no markup | — |
| 3. ID check (first time) | Sumsub (Compliance plan) | $1.85 once per new sender; $299/month minimum | Public price list (sumsub.com/pricing) + Sumsub email; simulated in demo | Ask partners whether they do KYC themselves (then not needed) |
| 4. Sender pays €303, bank transfer | Stripe | −€1.52 | Measured (test balance transaction) | — |
| 4. Alternative: pay-by-bank / SEPA Instant to partner IBAN | Tink / partner | ≈ €0–0.30 | Estimate | Per-payment quote from Tink/TrueLayer/partner |
| 4. If card, today (sender pays €306) | Stripe (demo) | −€4.84 | Measured, Stripe Italy price list | — |
| 4. If card, planned | **Adyen (interchange++), future card provider** | ≈ −€2.90–3.20 | adyen.com/pricing: fixed fee + interchange++ + 0.60% | Sales quote (markup, minimum invoice, remittance eligibility). Not used yet: needs a company, a licensed partner and onboarding |
| 5. EUR → EURC | Circle Mint | €0 ? | €0 in sandbox | Circle quote: mint fee, wire-in fee, minimums |
| 6. Send on Solana | Solana network | ≈ €0.0003 | Measured on devnet | — |
| 7. EURC → GEL | Georgian exchange | ≈ −€1.50 (0.5% assumed) | Assumption, biggest unknown | Written quotes from 2–3 Georgian VASPs + one small real trade vs NBG rate |
| 8. Lari to the card | Exchange / bank payout | ≈ €0–0.20 | Guess, simulated | Exchange payout price; TBC/BoG tariffs |
| 9. Recipient notified | Meta utility template | a few cents (only outside 24 h) | Meta rate card | Meta rate card for Georgia |
| Production | Licensed partner | ? | — | Partner quote; may replace steps 4–8 |

Totals, bank transfer: income €3.00; costs today ≈ €3.02–3.22 → **net ≈ −€0.02 to −€0.22**. With pay-by-bank at €0.20 and a 0.25% spread → **net ≈ +€1.85 to +€2.05**.
Totals, card: income €6.00; Stripe −€4.84, spread −€1.50 → **net ≈ −€0.34**; with Adyen (≈ €2.90–3.20) → **≈ +€1.3 to +€1.6**.
Excludes the one-time ID check. Our arithmetic; estimates until quotes arrive.

---

## J. Money chain: which partner helps at each step, and can a licence replace them 

Image for the board: `docs/assets/money-chain-partners.png` (source `money-chain-partners.html`). Not legal advice; confirm with lawyers in Italy and Georgia.

| Step | Partner | How they help | Without them | Replace with our own licence? |
|---|---|---|---|---|
| 1. Chat and price | Meta WhatsApp Cloud API (+ Groq AI, NBG rate API) | Messages, templates, Georgian AI, official rate | No WhatsApp channel; own app/web form | **No, platform.** Needs Meta business verification |
| 2. ID check | Sumsub, or partner's own KYC | Passport + selfie + AML screening via link in WhatsApp; $1.85/new sender, $299/month min | Can't legally accept money (AML) | **Partly.** Licence makes us responsible; we still buy a KYC tool |
| 3. Collect €303 | Licensed EU payment partner (Intelexpress/MoneyGram type); rails SEPA Instant, Tink, Adyen | Receives and safeguards euros, legal remitter | We may not receive or hold customer money | **Yes.** EU payment institution (money remittance): €20k capital PSD2, €40k PSD3; interim: agent (OAM). Still need bank, Tink, Adyen |
| 4. EUR → EURC | Circle (Circle Mint) | Mints/redeems EURC 1:1 | Partner FX + SWIFT, slower/costlier | **Partly.** Circle stays issuer; holding/transferring crypto for customers in the EU needs MiCA CASP, and EBA says stablecoin transfers may need PSD2 too |
| 5. Cross the border | Solana network | Seconds, ≈ €0.0003, 24/7 | SWIFT/correspondent banks (1–3 days) | **No, network** |
| 6. EURC → lari | Georgian exchange registered as VASP with NBG | Converts to GEL near NBG rate, GEL liquidity | No lari; fall back to partner FX | **Partly.** Our own NBG VASP registration; still need GEL liquidity and banks |
| 7. Lari to card | TBC / Bank of Georgia (via exchange or Thunes/TerraPay) | Credit card/IBAN in GEL | Only cash pickup | **Partly.** NBG payment service provider registration (fee GEL 10,000); still need Georgian bank accounts |

Today: the licensed partner covers steps 2–3 (often 6–7). After own licences: OnTetri runs 2–7 and keeps the partner's margin; vendors stay. Never replaceable by a licence: Meta, Solana, Circle as issuer, Georgian banks.

Sources: `04-regulation.md`; NBG VASPs https://nbg.gov.ge/en/page/virtual-asset-service-providers-vasps; Ashurst, stablecoin transfers under MiCA/PSD2 https://www.ashurst.com/en/insights/when-do-crypto-firms-need-additional-eu-licences-for-stablecoin-transfers; Sumsub pricing https://sumsub.com/pricing/

---

## K. Sources: where every number on the board comes from

Image for the board: `docs/assets/sources.png`. Links in an image can't be clicked, so paste the links below as text (or a sticky) next to it. Checked 28 Nov 2026: every link answered (Ria and Solana block automated checks but open in a browser). **LINK** = open it to verify · **OURS** = our own measurement or arithmetic, verify in our dashboard · **ESTIMATE** = our assumption, no link exists · **NO LINK** = not public, needs a quote.

### Market and exchange rate
- Italy → Georgia $621.4M (2025), 1.74M transfers, avg $358; 2024 $567.0M; Jan–Oct 2026 $542.3M: **LINK** https://reports.nbg.gov.ge/f1a77cc6-e0e0-4ce1-b184-238b773e44f2/c69faf55-3aa3-403b-95c8-82bb6b8bf92c (NBG "Money Transfers GE"; our export in `market-data/`)
- NBG rate 1 € = 2.8406 ₾: **LINK** https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/?currencies=EUR
- 852.18 ₾ for €300, fee pool $6.2M/yr, 1% share ≈ $62k: **OURS** (arithmetic from the two lines above)
- Italy average remittance cost 7.04%: **LINK** https://documents1.worldbank.org/curated/en/099053025160028449/pdf/P179351-627082db-1078-448b-9b66-660ea3287ace.pdf

### Competitor prices (€300 to a Georgian account in lari)
- Western Union 771.96 ₾: **LINK** https://www.westernunion.com/it/en/currency-converter/eur-to-gel-rate.html
- Ria 788.32 ₾: **LINK** https://www.riamoneytransfer.com/en-it/send-money-to-georgia/
- Wise 832.03 ₾ (bank) / 825.52 ₾ (card): **LINK** https://wise.com/gateway/v1/price?sourceAmount=300&sourceCurrency=EUR&targetCurrency=GEL&profileCountry=IT
- Remitly 841.62 ₾, euro payout fee €5.99: **LINK** https://www.remitly.com/it/en/georgia/pricing
- Euro trap, BoG buys € at 2.7920: **LINK** https://bankofgeorgia.ge/en/currencies (moves during the day; ours was 14:43)
- MoneyGram, Intelexpress: **NO LINK** (MoneyGram needs interaction/login: https://www.moneygram.com/it/en/corridor/georgia; Intelexpress needs a partner quote)

### Our costs per transfer
- Stripe bank transfer €1.52 on €303, card €4.84 on €306: **OURS** (Stripe dashboard, Italy account, test mode → Payments → payment → balance transaction)
- Stripe price list (EU card 1.5% + €0.25, premium 2.8% + €0.25, non-EU 3.15% + €0.25, bank transfer 0.5% cap €5, SEPA debit €0.35, dispute €20): **LINK** https://stripe.com/en-it/pricing and https://stripe.com/en-it/pricing/local-payment-methods
- Adyen fixed fee + interchange++ + 0.60%: **LINK** https://www.adyen.com/pricing (≈ €2.90–3.20 total is our arithmetic; scheme fees are our **ESTIMATE**)
- EU interchange cap 0.2% / 0.3%: **LINK** https://eur-lex.europa.eu/eli/reg/2015/751/oj
- Mollie 1.8% + €0.25: **LINK** https://www.mollie.com/pricing
- Sumsub $1.85, $299/month min: **LINK** https://sumsub.com/pricing/ (50 free checks: Sumsub's email)
- Pay-by-bank / SEPA Instant via partner ≈ €0–0.30: **NO LINK** (Tink/TrueLayer quote)
- Circle Mint fees: **NO LINK** (ask Circle; EURC info https://www.circle.com/eurc)
- Solana ≈ €0.0003: **OURS** (Explorer link per order in /admin) · rules: https://solana.com/docs/core/fees
- Georgian exchange spread 0.5%: **ESTIMATE** (quotes from 2–3 VASPs)
- Payout ≈ €0–0.20: **ESTIMATE**
- WhatsApp pricing: **LINK** https://developers.facebook.com/docs/whatsapp/pricing
- Groq ≈ €0.0001/message: **ESTIMATE** from https://groq.com/pricing
- Net per transfer figures: **OURS** (arithmetic, `14-fee-and-costs.md`)
- Licensed partner's share: **NO LINK** (partner quotes)

### Licences and rules (not legal advice)
- €20k (PSD2) / €40k (PSD3) capital: **LINK** https://www.buckinghamcapitalconsulting.com/post/eu-payment-institution-licence-how-to-get-authorised-in-europe-2026 and https://www.algoodbody.com/files/uploads/news_insights_pub/PSD3-PSR_Article_for_Fintechs_06.pdf
- OAM agents in Italy: **LINK** https://osborneclarke.com/insights/psps-and-iemls-italy-now-live-oam-register-contracting-parties-and-agents and https://www.organismo-am.it/
- NBG PSP fee GEL 10,000: **LINK** https://nbg.gov.ge/en/page/payment-system-operators-group-3
- NBG VASP registration: **LINK** https://nbg.gov.ge/en/page/virtual-asset-service-providers-vasps
- MiCA CASP / PSD2 for stablecoin transfers: **LINK** https://www.ashurst.com/en/insights/when-do-crypto-firms-need-additional-eu-licences-for-stablecoin-transfers
- SEPA Instant pricing rule: **LINK** https://eur-lex.europa.eu/eli/reg/2024/886/oj

### Our product and evidence
- Survey (3 answers, none from Italy): **OURS** (Google Form → Responses, private) · public form https://forms.gle/PiNqPDrMTXHjWMbT8
- Live prices €303 / €306: **LINK** https://ontetri-production.up.railway.app/api/public/quote?amount=300
- 75 tests: **OURS** (private repo github.com/t1chita/ontetri-demo) · website https://ontetri.lovable.app

---

## L. What to learn, what to look at, where to read it

Image for the board: `docs/assets/learning-map.png`. Not legal advice: use it to prepare questions for a fintech lawyer and partners. Links checked 28 Nov 2026.

### 1. Learn first (before partner and lawyer calls)
- **PSD2, money remittance and payment institutions.** EU payment law; money remittance is Annex I point 6; safeguarding Art. 10; agents Art. 19. Decides licence vs agent vs technical provider. https://eur-lex.europa.eu/eli/dir/2015/2366/oj
- **PSD3 / PSR (coming).** Replaces PSD2; remittance capital €20k → €40k. https://finance.ec.europa.eu/publications/financial-data-access-and-payments-package_en
- **Agents and the OAM register (Italy).** Our biggest open question: technical provider or agent? https://www.organismo-am.it/ · Banca d'Italia: https://www.bancaditalia.it/compiti/vigilanza/intermediari/index.html
- **AML / KYC.** Identify senders, screen sanctions/PEPs, report suspicious activity. EU AML Regulation https://eur-lex.europa.eu/eli/reg/2024/1624/oj · AMLA https://www.amla.europa.eu · Georgia's Financial Monitoring Service https://fms.gov.ge

### 2. Learn next (digital euro rail and Georgia)
- **MiCA.** EU crypto law; EURC is an e-money token (EMT); holding/transferring crypto for customers needs CASP authorisation. https://eur-lex.europa.eu/eli/reg/2023/1114/oj · ESMA: https://www.esma.europa.eu/esmas-activities/digital-finance-and-innovation/markets-crypto-assets-regulation-mica
- **EBA on PSD2 + MiCA overlap.** Transferring EMTs for customers may also need a PSD2 licence. https://eba.europa.eu/sites/default/files/2025-07/bde8c438-bb3f-4343-a158-f42b7afc9650/EBA%20Op%202025%2008%20%28No-Action%20letter%20on%20PSD2-MICA%20interplay%29.pdf · summary: https://www.ashurst.com/en/insights/when-do-crypto-firms-need-additional-eu-licences-for-stablecoin-transfers
- **Travel Rule (Transfer of Funds Regulation).** Sender/recipient data travels with each crypto transfer. https://eur-lex.europa.eu/eli/reg/2023/1113/oj
- **Georgia: payment services and VASPs.** Law https://matsne.gov.ge/en/document/view/1673253 · NBG https://nbg.gov.ge/en/page/law-on-payment-services · VASPs https://nbg.gov.ge/en/page/virtual-asset-service-providers-vasps (check our exchange partner is registered)

### 3. Good to know (product rules and market)
- **Strong Customer Authentication / 3-D Secure.** PSD2 Art. 97 + EBA standards. https://eur-lex.europa.eu/eli/reg_del/2018/389/oj
- **SEPA Instant + card fee cap.** https://eur-lex.europa.eu/eli/reg/2024/886/oj · https://eur-lex.europa.eu/eli/reg/2015/751/oj
- **GDPR.** Waitlist, chats, ID documents; processors Meta, Groq, Sumsub, Lovable. https://eur-lex.europa.eu/eli/reg/2016/679/oj
- **WhatsApp Business rules.** https://business.whatsapp.com/policy · pricing https://developers.facebook.com/docs/whatsapp/pricing
- **Remittance prices and market.** https://remittanceprices.worldbank.org (blocks automated checks, opens in a browser) · NBG Money Transfers GE https://reports.nbg.gov.ge/f1a77cc6-e0e0-4ce1-b184-238b773e44f2/c69faf55-3aa3-403b-95c8-82bb6b8bf92c
