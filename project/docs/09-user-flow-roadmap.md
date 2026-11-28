# 09 — User Flow Roadmap (for the website)

Build brief for Claude Code. It describes the real path of one transfer, from a sender in Italy to GEL arriving in Georgia, and how to show it on two website pages as a winding-road roadmap (tap a checkpoint, a popup explains it).

- **Page A: `/hackathon`**: the demo. Stripe test mode, a simulated payout provider, a fake GEL deposit notification. No real money moves.
- **Page B: `/how-it-works`**: the real launch. A licensed partner moves the money. Ontetri is the WhatsApp front end and never holds funds.

Read `CLAUDE.md` and `docs/02` to `docs/04` for background. Not legal advice. Anything marked **(unverified)** must be checked before it appears as a fact on the live site.

---

## 1. The flow (the list)

1. **Sender in Italy opens ontetri.ai** and types an amount (e.g. €200). The page shows roughly how many GEL the family gets.
2. **Taps "Send on WhatsApp."** WhatsApp opens with a ready-made message.
3. **Bot greets and asks the amount. User replies "200".**
4. **Bot asks who gets it: name as on ID, bank (TBC or Bank of Georgia), their WhatsApp number. User answers.**
5. **Bot shows the quote (fee, rate, GEL received). User taps Confirm.**
6. **First time only: identity check** (ID photo and selfie) on a secure page.
7. **Bot sends a payment link.** On that page the user enters the recipient's account number (IBAN) and pays by card. Bot confirms with a reference.
8. **Background: money is collected and checked** (card charge, fraud check, sanctions and AML screening).
9. **Background: EUR is converted to GEL and paid out** to the recipient's bank in Georgia.
10. **Family gets GEL in their TBC or BoG account plus a WhatsApp message.** Sender gets "Delivered ✅". Next time the bot offers: "Send €200 to Nino again?"

### Sample chat (Georgian, with English)

| # | Who | Georgian | English |
|---|---|---|---|
| 2 | User (prefilled) | გამარჯობა, მინდა ფულის გაგზავნა საქართველოში | Hi, I want to send money to Georgia |
| 3 | Bot | გამარჯობა! 👋 მე ვარ Ontetri. რამდენი ევროს გაგზავნა გსურთ? | Hi! 👋 I'm Ontetri. How many euros would you like to send? |
| 3 | User | 200 | 200 |
| 4 | Bot | ვის უგზავნით? დაწერეთ მიმღების სახელი და გვარი ზუსტად ისე, როგორც პირადობის მოწმობაშია. | Who are you sending to? Write the recipient's first and last name exactly as on their ID. |
| 4 | User | ნინო ბერიძე | Nino Beridze |
| 4 | Bot | რომელ ბანკში მიიღებს ნინო თანხას? [TBC] [საქართველოს ბანკი] [სხვა] | Which bank will Nino receive the money in? [TBC] [Bank of Georgia] [Other] |
| 4 | User | TBC | TBC |
| 4 | Bot | ნინოს WhatsApp ნომერი? ჩარიცხვისას მასაც შევატყობინებთ. | Nino's WhatsApp number? We'll let her know when the money arrives. |
| 4 | User | +995 5XX XX XX XX | +995 5XX XX XX XX |
| 5 | Bot | გზავნით: 200.00 € · საკომისიო: 0.00 € (პირველი გადარიცხვა უფასოა) · კურსი: 1 € = 3.10 ₾ · ნინო მიიღებს: 620.00 ₾ · ჩარიცხვა: დღესვე. ვადასტურებთ? [დადასტურება] [შეცვლა] | You send: €200.00 · Fee: €0.00 (first transfer free) · Rate: €1 = ₾3.10 · Nino gets: ₾620.00 · Arrives: today. Confirm? [Confirm] [Change] |
| 5 | User | დადასტურება | Confirm |
| 6 | Bot | პირველი გადარიცხვისთვის საჭიროა ვინაობის დადასტურება. ეს ერთხელ ხდება და 2 წუთს გრძელდება. 👇 [ლინკი] | For your first transfer we need to verify your identity. It's one time and takes 2 minutes. 👇 [link] |
| 7 | Bot | გადაიხადეთ უსაფრთხო გვერდზე 👇 [ლინკი]. ბარათის მონაცემებს ჩატში არასდროს ვითხოვთ. | Pay on the secure page 👇 [link]. We never ask for card details in the chat. |
| 7 | Bot | ✅ გადახდა მიღებულია. კოდი: ONT-4821. შეგატყობინებთ, როცა ნინო თანხას მიიღებს. | ✅ Payment received. Reference: ONT-4821. We'll tell you when Nino gets the money. |
| 9 | Bot | 💸 თანხა გაიგზავნა საქართველოში. | 💸 Money sent to Georgia. |
| 10 | Bot → sender | 🎉 ნინომ მიიღო 620.00 ₾ TBC ანგარიშზე. | 🎉 Nino received ₾620.00 in her TBC account. |
| 10 | Bot → Nino | გამარჯობა ნინო! თემურმა გამოგიგზავნათ 620.00 ₾. თანხა უკვე თქვენს TBC ანგარიშზეა. — Ontetri | Hi Nino! Temuri sent you ₾620.00. It's already in your TBC account. — Ontetri |
| 10 | Bot (next time) | გავუგზავნოთ ისევ 200 € ნინოს? [დიახ] [სხვა თანხა] | Send €200 to Nino again? [Yes] [Different amount] |

Notes on the chat:
- The rate **3.10** and the **free first transfer** are placeholders for illustration. Real numbers come from the partner's quote API.
- The recipient's IBAN is entered on the secure page, not in the chat. WhatsApp policy says not to collect account numbers in chat, and whether a recipient IBAN counts is an open question (`docs/04`).
- Have a native speaker proofread the Georgian before launch. Gender: Georgian has no grammatical gender, so the same text works for any recipient. The English uses "her" only because the sample recipient is Nino.
- Every bot message should accept "ადამიანი" / "human" to reach a person (WhatsApp policy requires a human escalation path).

---

## 2. Two versions side by side

| Step | Hackathon demo (`/hackathon`) | Real launch (`/how-it-works`) |
|---|---|---|
| 1. Website | ontetri.ai/hackathon | ontetri.ai |
| 2–5. Chat | WhatsApp Cloud API, test number | WhatsApp Cloud API, verified business number |
| 5. Quote | Fixed demo rate from a config file | Live quote from the partner's API |
| 6. KYC | Skipped or a mock screen ("Verified ✅") | Partner's hosted KYC (or a KYC vendor the partner approves) |
| 7. Payment | Stripe Checkout in **test mode** via a link from WhatsApp. Test card 4242 4242 4242 4242 | Partner's hosted payment page, or a licensed PSP the partner uses |
| 8. Collection and checks | Stripe test webhook. Compliance step is simulated | Partner collects EUR into its safeguarded account and runs AML, sanctions and fraud checks |
| 9. FX and payout | **Simulated payout provider** (our own small service) moves the status forward on timers | Partner converts EUR to GEL and pays out via its Georgian bank network |
| 10. Delivery | Fake "₾620 deposited" message to a teammate's WhatsApp, clearly labelled demo | Real GEL in the recipient's TBC/BoG account, real WhatsApp notification |
| Legal provider to the customer | None (no real money) | The licensed partner |

**Why not just use Stripe for real?** Stripe can take a card payment for a merchant, but passing that money on to a third person in another country is money remittance, which needs a licence (or acting for someone who has one). So Stripe is fine for the demo's payment screen and is not the remittance itself.

**Why a simulated payout provider?** MoneyGram's sandbox needs a signed agreement first, and the other partners have no public sandbox we can use by 27 Nov. Ask the hackathon organisers to confirm a simulated provider is allowed.

---

## 3. Checkpoint popups

Each checkpoint opens a popup with the same four tabs: **What happens**, **Partner**, **Alternatives**, **Risks**. Where demo and live differ, both are given. This section is the source text for the JSON in section 5.

### Checkpoint 1: Lands on the site
- **What happens:** Sender (Georgian in Italy) opens ontetri.ai from an ad, a Facebook group or a friend's link. Types an amount, sees an estimated GEL amount, and one big button: "Send on WhatsApp". No sign-up on the site.
- **Partner:** Demo: none, static rate. Live: estimate comes from the partner's quote API, cached for a few minutes.
- **Alternatives:** Skip the site and start from a WhatsApp link in ads or a QR code on posters in Georgian shops and churches in Italy.
- **Risks:** Meta reviews the whole online presence. The site must say clearly who the licensed provider is and must not promise rates it can't hold. Showing a rate that differs from the final quote loses trust.

### Checkpoint 2: Taps WhatsApp
- **What happens:** The button is a deep link `https://wa.me/<number>?text=<prefilled message>`. WhatsApp opens with the message ready. User presses send. This first message from the user opens a 24-hour window where the bot can reply freely.
- **Partner:** Meta WhatsApp Cloud API (direct, or through a Business Solution Provider such as Twilio or 360dialog).
- **Alternatives:** Telegram or Viber later. A web chat fallback if the WhatsApp account is ever restricted.
- **Risks:** Business verification and display-name approval take time. On desktop without WhatsApp installed, the link opens WhatsApp Web, so show a QR code too.

### Checkpoint 3: Bot greets, asks the amount
- **What happens:** Bot replies in Georgian, one question per message. Accepts "200", "200 ევრო", "€200", or a voice note (later: speech to text in Georgian). Checks limits (min/max per transfer, set by the partner).
- **Partner:** Demo: our bot backend. Live: same bot, limits from the partner.
- **Alternatives:** Buttons with common amounts (€100, €200, €300). Ask in GEL ("Nino should get 600 ₾") and calculate EUR backwards.
- **Risks:** Misread amounts. Always repeat the amount back in the quote before payment.

### Checkpoint 4: Recipient details
- **What happens:** Bot asks name as on ID, bank (buttons: TBC, Bank of Georgia, Other), and the recipient's WhatsApp number. Saves the recipient for next time.
- **Partner:** Demo: stored in our database. Live: recipient data passed to the partner, who checks it at payout.
- **Alternatives:** Cash pickup at a partner branch (code sent straight to the recipient's WhatsApp). Card-number payout if the partner supports it.
- **Risks:** A name that doesn't match the bank account makes the payout fail or get returned. The recipient's IBAN goes on the secure page (step 7), not the chat, until Meta/BSP confirm it's allowed **(unverified)**.

### Checkpoint 5: Quote and confirm
- **What happens:** Bot shows amount, fee, rate, GEL received and arrival time in one message. User taps Confirm or Change. The quote is locked for a short time (e.g. 15 minutes).
- **Partner:** Demo: fixed rate from config. Live: partner quote API (rate includes the partner's FX margin and Ontetri's revenue share).
- **Alternatives:** Show a comparison line ("Bank transfer would give ~₾X less"), only once we have real, checked numbers.
- **Risks:** Rate moves between quote and payment. The price must be all-in and clear (EU rules on transparent fees and exchange rates for payment services apply to the partner, and our copy must not contradict them).

### Checkpoint 6: Identity check (first time only)
- **What happens:** Sender uploads ID or residence permit and takes a selfie on a secure page. Required for money transfer under EU AML rules. Done once. Higher amounts may need proof of address or source of funds.
- **Partner:** Demo: mock page, auto-approved. Live: the partner's hosted KYC, or a KYC vendor the partner approves (e.g. Sumsub, Onfido, Veriff) **(which one: unverified)**.
- **Alternatives:** Video call KYC. In-person check at a partner agent in Italy (Intelexpress has offices there).
- **Risks:** Drop-off at this step is the biggest conversion loss. Senders without a valid Italian residence permit may be rejected. Never collect ID photos inside WhatsApp.

### Checkpoint 7: Pay on the secure page
- **What happens:** Bot sends a link. The page shows the locked quote, asks for the recipient's IBAN (GE + 20 characters, validated), and takes the card (debit, Postepay, Apple Pay/Google Pay). After payment the user lands on a "Done, go back to WhatsApp" screen and the bot sends a reference.
- **Partner:** Demo: Stripe Checkout in test mode (Payment Link or Checkout Session; IBAN as a custom field or on our page before redirect). Live: partner's hosted payment page, or a licensed PSP contracted by the partner.
- **Alternatives:** SEPA bank transfer (cheaper, slower). Cash at shops with a code (later phase).
- **Risks:** Card fraud and chargebacks; the partner's fraud rules may block some cards. 3-D Secure adds a step. Ontetri must never see full card numbers.

### Checkpoint 8: Background: collection and compliance
- **What happens:** The card is charged and EUR lands in the partner's safeguarded account (kept separate from the partner's own money). The partner screens sender and recipient against sanctions lists, runs AML rules (amount, frequency, patterns) and fraud checks. Suspicious transfers are held for review. Bot status: "Payment received".
- **Partner:** Demo: Stripe test webhook `checkout.session.completed`, then a simulated "compliance OK" after a few seconds. Live: the partner (Intelexpress / MoneyGram / Wise / Thunes, depending on the deal).
- **Alternatives:** If the partner only does payout (Thunes-style), an EU licensed payment institution collects EUR and does compliance.
- **Risks:** False positives delay real transfers. Ontetri may be seen as an agent with its own AML duties (OAM registration in Italy) **(lawyer to confirm)**.

### Checkpoint 9: Background: FX and payout
- **What happens:** The partner converts EUR to GEL (GEL is the only legal tender in Georgia) and sends it through its Georgian bank network to the recipient's account. The partner's webhook tells Ontetri: sent, delivered, or failed. Bot status: "Money sent to Georgia".
- **Partner:** Demo: simulated payout provider, statuses on timers. Live: lead candidate **Intelexpress** (pays out at TBC, BoG and other Georgian banks). Alternatives below.
- **Alternatives:** MoneyGram (account deposit to Georgian banks), Wise Platform, Thunes or TerraPay (payout networks). Later: **USDC as the settlement layer** (see section 4).
- **Risks:** Payout fails on a name mismatch and money comes back slowly. Partner downtime. Prefunding cost for the partner. Weekend and holiday processing at Georgian banks **(unverified)**.

### Checkpoint 10: Family receives GEL
- **What happens:** GEL appears in Nino's TBC or BoG account. Nino gets a WhatsApp message from Ontetri, and the sender gets "Delivered ✅". Next time the bot offers to repeat the transfer in one tap.
- **Partner:** Demo: a fake deposit message sent to a teammate's phone, labelled "Demo". Live: partner confirms delivery; the receiving bank (TBC/BoG) credits the account.
- **Alternatives:** Partnership with TBC or Bank of Georgia so the deposit also shows a branded "Sent with Ontetri" note in their app (Félix did deals with receiving-side players).
- **Risks:** Messaging Nino first needs an approved WhatsApp template and some form of opt-in **(unverified, check with Meta/BSP)**. The demo deposit message must not copy TBC's or BoG's logo or SMS style.

---

## 4. Later: USDC as the settlement layer (real page, "Future" block)

Not part of the launch. Show it as phase 3 on `/how-it-works`.

How it would work:
1. Sender pays in EUR, same as today (card on the partner's page).
2. A **MiCA-licensed EU provider** converts EUR to USDC (or EURC) and sends it on-chain. Example: Circle, which says USDC/EURC are MiCA-compliant through its French e-money licence **(unverified, check current status)**.
3. A **Georgian virtual asset service provider (VASP) registered with the National Bank of Georgia** receives the USDC and sells it for GEL **(which VASPs, and whether they may pay out to third-party bank accounts: unverified)**.
4. GEL goes to the recipient's TBC/BoG account, same as today. Sender and family never see crypto.

Why: settles 24/7 in minutes, less prefunding in Georgia, cheaper than correspondent banking at volume.
Risks: still needs licensed parties on both ends; EU "travel rule" (sender and recipient data must travel with every crypto transfer); NBG VASP rules; Ontetri must not hold the crypto itself; reputational risk of "crypto" with older users, so it stays invisible.

---

## 5. Page spec

Suggested stack (from `CLAUDE.md`, a suggestion, not a decision): Vite + TypeScript, plain CSS or Tailwind, SVG road, GSAP for animation. One shared `Roadmap` component, two pages, two data modes.

### 5.1 Shared roadmap component

**Look:** like the reference image. An isometric grey road with white dashed centre line, winding left to right in zigzags. Numbered pins (01–10) sit on the road. Next to each pin, a coloured round pedestal with an icon and a short label card. A finish flag at checkpoint 10.

**Layout:**
- Desktop (≥ 900px): road winds left to right across 2–3 rows (like the image).
- Mobile (< 900px): road runs top to bottom in an S-curve. Pins on the road, labels alternate left and right. No horizontal scroll.
- Checkpoints 8 and 9 (background) sit on a road section with a different look: darker tint, a tunnel or "behind the scenes" label, and a dotted outline on their pedestals. Legend: "You see this" vs "Happens in the background".

**Behaviour:**
- Every pin and pedestal is a `<button>`. Tap, click, Enter or Space opens the popup for that checkpoint.
- Popup: a centred modal on desktop, a bottom sheet on mobile. Contains: number + title, the sample chat bubbles for that step (Georgian with English underneath, toggle "ქართული / English"), then four tabs: What happens · Partner · Alternatives · Risks. Unverified items show a small "unverified" badge.
- Popup footer: "← Previous" and "Next →" to walk the whole flow without closing.
- Esc or tapping outside closes. Focus moves into the popup and returns to the pin on close. `role="dialog"`, `aria-modal="true"`, labelled by the title.
- On scroll into view, a small car (or a coin icon) travels along the road and each pin lights up as it passes. Respect `prefers-reduced-motion`: no travel animation, everything visible at once.
- URL hash `#step-7` opens that popup directly (useful for pitching).
- `mode` prop: `"demo"` or `"live"`. It picks which `partner` text and badges to show.

### 5.2 Page A: `/hackathon`

Goal: judges understand the product in 30 seconds and can try it on their own phone.

| # | Block | Content |
|---|---|---|
| 1 | Top banner | "Hackathon demo · test mode · no real money moves" (always visible, yellow) |
| 2 | Hero | Title: "Send money home from a WhatsApp chat." Sub: "Georgians in Italy send euros, family in Georgia gets lari in their bank account. No office, no code." Buttons: "Try the demo on WhatsApp" (deep link) + QR code. Small text: "Use test card 4242 4242 4242 4242, any future date, any CVC." |
| 3 | Phone mockup | Auto-playing chat replay (the sample chat from section 1), synced with the roadmap: when the chat reaches step N, pin N highlights |
| 4 | Roadmap | `mode="demo"`. Heading: "What happens behind one transfer" |
| 5 | Real vs simulated | Table from section 2, two columns: "In this demo" / "At launch" |
| 6 | Architecture | Simple diagram: WhatsApp ↔ Ontetri bot ↔ Stripe (test) ↔ Simulated payout provider → fake deposit message. Label: "Ontetri never holds money" |
| 7 | Why this matters | 3 short facts: Félix Pago proved WhatsApp remittance in the US (source links from `docs/01`), Georgians in Italy are a large diaspora (number from `docs/01`, cite it), payment on a linked page because WhatsApp Pay isn't available in Italy |
| 8 | Next steps | "From demo to launch": partner talks (Intelexpress first), lawyer review, pilot with 10–15 senders. Link to `/how-it-works` |
| 9 | Team | Temuri Chitashvili, iOS developer on the business banking app at TBC Uzbekistan (plain wording, lead with the TBC role) |
| 10 | Footer | "Demo only. Not a live payment service." |

### 5.3 Page B: `/how-it-works`

Goal: senders trust it; partners and investors see a credible plan.

| # | Block | Content |
|---|---|---|
| 1 | Hero | Title: "ფული სახლში, ერთი WhatsApp მესიჯით" / "Money home in one WhatsApp chat." Sub: "Send euros from Italy. Family gets lari in their TBC or Bank of Georgia account the same day." CTA: "Join the waitlist" (until launch) → later "Send on WhatsApp" |
| 2 | Amount widget | EUR input → estimated GEL. Before launch, show "example" next to the rate |
| 3 | Roadmap | `mode="live"`. Heading: "Your money's journey" |
| 4 | Who moves your money | "Ontetri is the chat. A licensed money transfer company moves the money." Partner name only after a signed contract. Until then: "Licensed EU partner (in discussion)". Do **not** show Intelexpress, MoneyGram, Wise or Thunes logos as partners before signing |
| 5 | Safety | 4 cards: We never hold your money · Card details only on a secure page · ID check once, by the licensed partner · Talk to a human anytime ("ადამიანი") |
| 6 | Fees | "One clear price before you pay." No numbers until the partner quote is real |
| 7 | What's next | Phase 1: Italy → Georgia, card. Phase 2: cash at shops, Greece and Cyprus. Phase 3: faster settlement with USDC behind the scenes (family still gets lari) |
| 8 | FAQ | Is it safe? Who is the licensed provider? What does the family need? (Just a bank account and WhatsApp.) How long does it take? What if the name is wrong? Do I need an Italian card? (Debit or Postepay.) |
| 9 | Footer | Legal name, licensed partner disclosure, privacy policy, complaints contact |

### 5.4 Checkpoint data (JSON)

Put this in `src/data/roadmap.json`. Fill all 10 checkpoints by copying the text from section 3 and the chat from section 1. Two complete examples below.

```ts
type Lang = { ka: string; en: string };

type ChatLine = { from: "bot" | "user" | "bot_to_recipient"; ka: string; en: string; buttons?: Lang[] };

type ModeText = { demo: string; live: string };

type Checkpoint = {
  id: number;                    // 1..10, also used for #step-N
  slug: string;
  lane: "front" | "background";  // background = steps 8 and 9
  icon: "globe" | "whatsapp" | "chat" | "user" | "receipt" | "id" | "card" | "shield" | "exchange" | "flag";
  color: string;                 // pedestal colour
  title: Lang;
  short: Lang;                   // one line on the label card
  chat: ChatLine[];              // empty for background steps
  popup: {
    whatHappens: string;
    partner: ModeText;
    alternatives: string[];
    risks: string[];
    unverified?: string[];       // shown with an "unverified" badge
  };
};
```

```json
[
  {
    "id": 1,
    "slug": "lands-on-site",
    "lane": "front",
    "icon": "globe",
    "color": "#F28C28",
    "title": { "ka": "საიტზე შესვლა", "en": "Lands on the site" },
    "short": { "ka": "თანხის შეყვანა, ლარში შეფასება", "en": "Types an amount, sees GEL estimate" },
    "chat": [],
    "popup": {
      "whatHappens": "A Georgian in Italy opens ontetri.ai, types an amount and sees roughly how many lari the family gets. One button: Send on WhatsApp. No sign-up on the site.",
      "partner": {
        "demo": "None. The rate is a fixed demo value.",
        "live": "Estimate comes from the licensed partner's quote API, cached for a few minutes."
      },
      "alternatives": [
        "Start directly from a WhatsApp link in ads",
        "QR codes on posters in Georgian shops and churches in Italy"
      ],
      "risks": [
        "Meta reviews the whole website, so it must name the licensed provider and avoid rate promises",
        "An estimate that differs from the final quote loses trust"
      ]
    }
  },
  {
    "id": 7,
    "slug": "pay-secure-page",
    "lane": "front",
    "icon": "card",
    "color": "#7B3FE4",
    "title": { "ka": "გადახდა უსაფრთხო გვერდზე", "en": "Pay on the secure page" },
    "short": { "ka": "IBAN და ბარათი, არა ჩატში", "en": "IBAN and card, never in the chat" },
    "chat": [
      { "from": "bot", "ka": "გადაიხადეთ უსაფრთხო გვერდზე 👇 [ლინკი]. ბარათის მონაცემებს ჩატში არასდროს ვითხოვთ.", "en": "Pay on the secure page 👇 [link]. We never ask for card details in the chat." },
      { "from": "bot", "ka": "✅ გადახდა მიღებულია. კოდი: ONT-4821. შეგატყობინებთ, როცა ნინო თანხას მიიღებს.", "en": "✅ Payment received. Reference: ONT-4821. We'll tell you when Nino gets the money." }
    ],
    "popup": {
      "whatHappens": "The bot sends a link. The page shows the locked quote, asks for the recipient's IBAN and takes the card (debit, Postepay, Apple Pay or Google Pay). Then the user goes back to WhatsApp and gets a reference.",
      "partner": {
        "demo": "Stripe Checkout in test mode. Test card 4242 4242 4242 4242. No real money moves.",
        "live": "The licensed partner's hosted payment page, or a licensed payment provider the partner uses."
      },
      "alternatives": [
        "SEPA bank transfer (cheaper, slower)",
        "Cash at shops with a code (later phase)"
      ],
      "risks": [
        "Card fraud and chargebacks",
        "3-D Secure adds a step",
        "Ontetri must never see full card numbers"
      ],
      "unverified": [
        "Whether the recipient's IBAN may be collected in the chat instead (WhatsApp policy)"
      ]
    }
  }
]
```

Suggested icons and colours for the rest: 2 whatsapp `#25D366`, 3 chat `#E0457B`, 4 user `#8A4FFF`, 5 receipt `#F2B705`, 6 id `#2BB3C0`, 8 shield `#5A6472`, 9 exchange `#3D7DD8`, 10 flag `#E8542E`.

### 5.5 Demo backend (only for `/hackathon`)

Status machine, one transfer:

```
quote_created → kyc_ok (mock) → payment_pending → paid (Stripe test webhook)
→ compliance_ok (+3s) → fx_locked (+3s) → sent (+5s) → delivered (+5s)
```

- Each status change sends a WhatsApp message to the sender (texts from section 1).
- On `delivered`, send the "Hi Nino" message to a teammate's number, prefixed "DEMO:".
- The simulated payout provider has the same interface we'd expect from a real partner (`createQuote`, `createTransfer`, webhook `transfer.status`) so swapping in a real partner later only changes one module.
- WhatsApp Cloud API test numbers can message only a few pre-registered phone numbers (about 5) **(unverified, check Meta docs)**. Register the judges' phones or use a teammate's phone on stage.

---

## 6. Open items before the live page goes up

1. Signed partner contract (and the partner's approval of the copy that names them).
2. Lawyer: is Ontetri a technical service provider or an agent (OAM)?
3. Meta/BSP: recipient IBAN in chat, and first message to the recipient (template + opt-in).
4. Real fee and rate from the partner to replace the placeholders.
5. Native speaker proofread of all Georgian copy.
6. Hackathon organisers: OK to use a simulated payout provider.
