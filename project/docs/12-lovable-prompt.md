# 12 — Lovable prompt for the main website (ontetri.ai)

Concept-only version: what the product is, who it's for, what the site must say and do. No design rules, so Lovable decides the look, layout and style itself.
Copy everything between the lines into Lovable as the first message.

---

Build the marketing website for **OnTetri**. You decide the design, layout, style and structure. Below is the concept and what the site needs to say and do.

## The product
OnTetri is a WhatsApp-first money transfer service for Georgians who live in Italy and send money to their families in Georgia.

- The sender opens WhatsApp and writes to the OnTetri bot in Georgian, for example "300 ევრო გოჩას" (300 euros to Gocha). Voice notes and typos are fine.
- The bot asks only what it needs (the recipient's phone the first time), shows exactly how many lari the family will receive, and the sender confirms.
- The sender pays on a secure web page: bank transfer (cheapest) or card (Postepay works too). Card details are never asked in the chat.
- The family gets a WhatsApp message, adds their Georgian bank card (TBC, Bank of Georgia or another bank) once, and the lari arrive on the card. They tap "მივიღე" (received) and the sender is notified.
- Next time the sender just writes "იგივე" (same) and pays with two taps.

## Why it matters
- Today Georgians in Italy usually go to a Ria, Western Union, MoneyGram or Intelexpress office on their day off, wait in a queue, pay cash and dictate a transfer code to the family, who then go to a branch. Apps like Wise or Revolut need installing, ID verification and the recipient's IBAN.
- Most of the price is hidden in the exchange rate. Sending €300 to a Georgian bank account in lari, the family receives (public calculators, 28 Nov 2026): Western Union 771.96 ₾ (≈10.9% lost), Ria 788.32 ₾ (≈7.5%), Wise bank transfer 832.03 ₾ (≈2.4%), Remitly 841.62 ₾ (≈2.5%). With OnTetri: 852.18 ₾ (≈1.0%), because OnTetri uses the official National Bank of Georgia rate with no markup and charges a visible 1% fee.
- Receiving euros and converting them in the Georgian bank app loses about 1.7% more (Bank of Georgia buys euros at 2.7920 vs the official 2.8406, 28 Nov 2026). OnTetri pays out in lari at the official rate in one step.
- Italy → Georgia is a big corridor: $621M was sent in 2025 in 1.74 million transfers (National Bank of Georgia data).

## Audience
Georgians working in Italy, mostly aged 30–65 (carers, cleaners, builders), on Android phones, many with a Postepay card. Write in plain, warm Georgian with short sentences. Secondary audience: partners, investors and hackathon judges.

## Language
Georgian is the main language. Add an English version (language switch).

## Facts the site must state correctly
- Price: 1% fee (minimum €1); exchange rate = official National Bank of Georgia rate, no markup. Bank transfer is the cheapest way to pay; card payments may cost more.
- Limits: €10–€1000 per transfer.
- Recipient banks: TBC, Bank of Georgia and other Georgian banks, card or IBAN.
- Speed: in the pilot, minutes after the recipient has added their card.
- OnTetri never holds customers' money; a licensed payment partner does the regulated part. Partner talks are in progress.
- It is a **pilot**. Don't claim OnTetri is licensed, regulated, "the cheapest" or already serving customers. Don't invent testimonials, user numbers or statistics.

## What the site must do
1. **Live price calculator.** The visitor enters an amount in euros (default 300, between 10 and 1000) and sees how many lari the family receives, the fee, the rate and the total to pay. Get the numbers from our live API (debounce ~300 ms):
   `GET https://ontetri-production.up.railway.app/api/public/quote?amount={amount}`
   Example response: `{"sendEur":300,"feeEur":3,"totalEur":303,"receive":852.18,"receiveCurrency":"GEL","rate":2.8406,"rateSource":"NBG official rate, 28/11/2026","feePercent":1,"limitsEur":{"min":10,"max":1000},"withinLimits":true}`
   Show `rateSource`. If `withinLimits` is false, explain the €10–€1000 limit. If the API is down, show the last result or the example above with a note that the live rate is temporarily unavailable. Keep the API URL in one config constant.
2. **Comparison with today's options** (the figures above), dated "public calculators, 28 Nov 2026; prices change", easy to update or remove.
3. **Pilot waitlist form:** name, WhatsApp number (with country code, default +39), city in Italy, how they send money now (Ria / Western Union / MoneyGram / Intelexpress / bank / other), roughly how much per month (<€200 / €200–500 / >€500), and a required consent checkbox linking to the privacy page. Save submissions in the database (table `waitlist`, with a timestamp). Show a thank-you message: we'll write on WhatsApp when the pilot starts. No marketing trackers.
4. **Survey link:** "გაქვთ ხუთი წუთი? შეავსეთ მოკლე გამოკითხვა" → https://forms.gle/PiNqPDrMTXHjWMbT8
5. **WhatsApp demo link:** `https://wa.me/15551504423?text=%E1%83%92%E1%83%90%E1%83%9B%E1%83%90%E1%83%A0%E1%83%AF%E1%83%9D%E1%83%91%E1%83%90` (opens WhatsApp with "გამარჯობა"). Explain it's a demo number that replies only to test users until the pilot starts.
6. **How it works**, explained simply for the sender and for the family in Georgia, including the "იგივე" repeat.
7. **FAQ** covering: price, speed, banks, limits, safety, why lari and not euros, who is behind OnTetri (Tbilisi-based, pilot stage).
8. **Privacy page** (/privacy) in Georgian and English: what the waitlist collects (name, WhatsApp number, city, answers), why (to contact people about the pilot), no selling or sharing, deletion on request, contact email.
9. **Contact:** hello@ontetri.ai and the Facebook page.

## Technical
- Must work well on cheap Android phones and slow connections.
- Accessible (real headings, labels, keyboard focus, good contrast) and SEO-ready: title "OnTetri — ფული საქართველოში WhatsApp-იდან", Georgian meta description, share image.
