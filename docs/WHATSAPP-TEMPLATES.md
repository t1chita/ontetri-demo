# WhatsApp message templates to submit to Meta

WhatsApp lets a business send free-form messages only within 24 hours of the person's last message. A recipient who
has never written to OnTetri can only get an **approved template**. The demo falls back to Meta's English
`hello_world` today. For real use, submit these in Meta → WhatsApp Manager → Message templates.

Settings for all three: category **Utility**, language **Georgian (ka)** (check it is in Meta's language list).
Variables are `{{1}}`, `{{2}}`; Meta asks for a sample value for each. Names stay in the nominative after a colon,
so no case endings are needed inside a template.

## 1. `ontetri_recipient_invite`: first message to the recipient

Body:

> გამარჯობა! თქვენთვის ფულადი გზავნილი მზადდება.
> გამგზავნი: {{1}}
> თანხა: {{2}}
> მისაღებად ერთხელ დაამატეთ თქვენი ბარათი ან IBAN. ბარათის ნომერს ჩატში არასდროს გკითხავთ.

Button (URL, dynamic): **ბარათის დამატება** → `https://<your domain>/r/{{1}}`

Samples: `{{1}}` = ნანა ბერიძე, `{{2}}` = 1 600.00 ₾, URL suffix = `a1b2c3`

## 2. `ontetri_payout_done`: money has arrived

Body:

> თქვენ ჩაგერიცხათ {{1}}.
> გამგზავნი: {{2}}
> გთხოვთ, დაადასტუროთ მიღება.

Button (quick reply): **მივიღე**

Samples: `{{1}}` = 1 600.00 ₾, `{{2}}` = ნანა ბერიძე

## 3. `ontetri_details_reminder`: recipient hasn't added a card yet

Body:

> შეხსენება: თქვენთვის გამოგზავნილი თანხა ({{1}}) ელოდება ბარათის ან IBAN-ის დამატებას.

Button (URL, dynamic): **ბარათის დამატება** → `https://<your domain>/r/{{1}}`

Samples: `{{1}}` = 1 600.00 ₾, URL suffix = `a1b2c3`

## Before submitting

- Have a native speaker proofread the Georgian.
- The URL buttons need the permanent domain (see `HOSTING.md`); the tunnel URL changes too often.
- No emojis, no promotional words (Meta moves "offer", "discount" wording to the Marketing category, which costs more).
