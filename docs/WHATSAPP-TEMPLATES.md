# WhatsApp message templates to submit to Meta

## Implemented Georgian utility template

`ontetri_transfer_update`, category **UTILITY**, language **ka**:

> OnTetri-ში თქვენი ფულადი გზავნილის შესახებ ახალი შეტყობინებაა. დეტალების მისაღებად უპასუხეთ ამ შეტყობინებას. ბარათის მონაცემებს ჩატში არასდროს გთხოვთ.

No variables or dynamic buttons, so the approved template matches its send payload exactly.

1. Set `WHATSAPP_BUSINESS_ACCOUNT_ID` to Meta's account ID, not the phone-number ID. Use the existing `WHATSAPP_TOKEN` with template-management access; never paste it in chat.
2. Run `npx tsx scripts/whatsapp-template.ts submit` once in your trusted bot workspace. The script reads an existing template first and refuses to overwrite different shared content.
3. Run `npx tsx scripts/whatsapp-template.ts status` to read Meta's review result. Submission is not approval; review can take up to 48 hours.
4. Only after status **APPROVED**, set Railway `WHATSAPP_TEMPLATE_APPROVED=true`, `WHATSAPP_RECIPIENT_TEMPLATE=ontetri_transfer_update`, and `WHATSAPP_TEMPLATE_LANGUAGE=ka`, then redeploy.

The central message bus handles **all three** recipient paths: invitation, card-details reminder, and payout notification. Outside the 24-hour window, it persists the actual details and sends at most one utility template per hour. A template alone does not open that window: the recipient must reply. On their next actual WhatsApp message, stored details are sent in order. The window and pending details survive restarts when the existing data volume is mounted. Simulator messages never count as a real WhatsApp inbound.

Uncertain send outcomes are retained in `uncertainRecipientMessages` for operator review, not automatically replayed. There is no unattended worker; recovery waits for inbound traffic. Meta delivery callbacks are still logged, not a durable delivery inbox—this change does not claim end-to-end delivery tracking.

The scripts and sends use the bot's existing Meta account directly; no account/number is moved to another provider. Automatic submission is blocked until that account access is available to this workspace; manual submission in WhatsApp Manager is also possible.

## Future, richer templates (not submitted or used by this change)

WhatsApp lets a business send free-form messages only within 24 hours of the person's last message. A recipient who
has never written to OnTetri can only get an **approved template**. The demo falls back to Meta's English
`hello_world` previously. The implementation above replaces it; the richer designs below require separate approval before use.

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
