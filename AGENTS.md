# Bot architecture rules

- Keep model-specific rate-limit cooldowns and structured-output support in the shared Groq parser; all message paths must use the same bounded fallback.
- Route only explicit operator commands to support handling and serialize them on the customer queue; staff numbers retain ordinary sender and recipient behavior.
- Starting or replying to an existing support chat must pause automated conversation replies without resetting its draft; financial notifications and normal receipt acknowledgements remain independent.
- Make changes prospectively without migrations or rewrites of settled orders, payments, refunds, or messages.
