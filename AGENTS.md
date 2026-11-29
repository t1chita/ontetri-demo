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
