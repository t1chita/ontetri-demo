# Bot architecture rules

- Keep model-specific rate-limit cooldowns and structured-output support in the shared Groq parser; all message paths must use the same bounded fallback.
- Route only explicit operator commands to support handling and serialize them on the customer queue; staff numbers retain ordinary sender and recipient behavior.
- Starting or replying to an existing support chat must pause automated conversation replies without resetting its draft; financial notifications and normal receipt acknowledgements remain independent.
- Make changes prospectively without migrations or rewrites of settled orders, payments, refunds, or messages.
- Classify informational questions through the shared intent layer, but render answers from current configuration and Georgian copy; never let a model invent prices or timing guarantees.
- Repeat transfers create only new drafts and fresh quotes, carrying over exact-lari targets and applying explicit amount, recipient, and currency corrections without modifying prior orders.
- Recipient notifications use the central bus for all invite/reminder/payout paths; persist closed-window details and deliver them only after an actual WhatsApp inbound message, with an approved utility template used for re-engagement.
- Photos are read by a separate vision reader (Groq vision model, then Claude, then a typed-text clarification); it only extracts fields, and every customer-facing sentence comes from Georgian copy. Low-confidence or failed readings ask the customer instead of guessing.
- A photo never changes money state: receipts only help locate an order and trigger the existing provider check; names from photos need an explicit yes; IBANs are never taken from chat; card photos are refused, not forwarded and not remembered. Only WhatsApp media ids and scrubbed summaries are stored, never image bytes.
- Voice notes are transcribed by a separate speech-to-text step and then enter the normal text flow: the customer is shown what was heard, a spoken "yes" never confirms a price (the button must be tapped), and an unclear or failed transcript asks the customer to type. Audio bytes are never stored.
- A failed payment is announced only from the payment provider's own re-read state (or the simulated card form), with wording from copy; it never changes an order, reuses the still-valid payment link, and is rate-limited per order.
- The web inbox and the operator's WhatsApp commands share one operator action path on the customer's queue; messages to or from the operator's own number carry `operatorNotice` so they stay out of customer chats. Card photos never reach the inbox.
- Quality tracking stores only daily counters, hashed people counts and scrubbed samples of misunderstood messages: no phone numbers, no card data. Measuring must never block or change a reply.
