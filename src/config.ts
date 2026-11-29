import "dotenv/config";

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number, got "${raw}"`);
  return n;
}

/**
 * Stripe runs only with TEST keys. A live key stops the server: this demo must never take real money.
 * Without keys the pay page uses the built-in simulated card flow.
 */
export function stripeConfig(env: NodeJS.ProcessEnv = process.env) {
  const publishableKey = env.STRIPE_PUBLISHABLE_KEY || "";
  const secretKey = env.STRIPE_SECRET_KEY || "";
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET || "";
  if (!publishableKey && !secretKey) return { enabled: false as const, publishableKey, secretKey, webhookSecret };
  if (!publishableKey.startsWith("pk_test_") || !(secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_"))) {
    throw new Error("Stripe keys must both be TEST keys (pk_test_… and sk_test_…). Live keys are refused in this demo.");
  }
  return { enabled: true as const, publishableKey, secretKey, webhookSecret };
}

/** Circle runs only with a sandbox key (SAND_...): this demo must never move real EURC. */
export function circleKey(key?: string): string {
  if (!key) return "";
  if (!key.startsWith("SAND_")) throw new Error("CIRCLE_API_KEY must be a sandbox key (SAND_...). Live keys are refused in this demo.");
  return key;
}

export type LlmProvider = "groq" | "claude" | "rules";

/** LLM_PROVIDER wins if valid; otherwise Groq if its key is set, then Claude, then the offline rule parser. */
export function pickProvider(explicit?: string, groqKey?: string, anthropicKey?: string): LlmProvider {
  const p = (explicit || "").trim().toLowerCase();
  if (p === "groq" || p === "claude" || p === "rules") return p;
  if (p) console.warn(`Unknown LLM_PROVIDER "${explicit}", choosing automatically`);
  if (groqKey) return "groq";
  if (anthropicKey) return "claude";
  return "rules";
}

export const config = {
  port: num("PORT", 3000),
  publicUrl: (process.env.PUBLIC_URL || "http://localhost:3000").replace(/\/$/, ""),
  feePercent: num("FEE_PERCENT", 1.5),
  feeMinEur: num("FEE_MIN_EUR", 1.0),
  /** Extra percent when paying by card (bank transfer is the base price; EU bans card surcharges above cost, a cheaper bank price is fine). */
  cardExtraPercent: num("CARD_EXTRA_PERCENT", 1.0),
  quoteTtlMinutes: num("QUOTE_TTL_MINUTES", 10),
  /** Per-transfer limits in euros, enforced in code (never by the AI). */
  maxTransferEur: num("MAX_TRANSFER_EUR", 1000),
  minTransferEur: num("MIN_TRANSFER_EUR", 10),
  fallbackEurGel: num("FALLBACK_EUR_GEL", 3.1),
  anthropicKey: process.env.ANTHROPIC_API_KEY || "",
  claudeModel: process.env.CLAUDE_MODEL || "claude-opus-5-5",
  groqKey: process.env.GROQ_API_KEY || "",
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  /** Separate production model, used only after confirmed Groq rate-limit rejections. Empty disables it. */
  groqFallbackModel: process.env.GROQ_FALLBACK_MODEL ?? "openai/gpt-oss-20b",
  /** Reads customer photos (payment errors, receipts, bank details). Chat text stays on GROQ_MODEL. Empty disables Groq vision. */
  groqVisionModel: process.env.GROQ_VISION_MODEL ?? "meta-llama/llama-4-scout-17b-16e-instruct",
  /** Largest photo the bot downloads and reads. */
  maxImageBytes: num("MAX_IMAGE_BYTES", 5_000_000),
  /** Preferred voice-note transcriber (ElevenLabs Scribe, far more accurate for Georgian than Whisper). Without a key Groq is used. */
  elevenLabsKey: process.env.ELEVENLABS_API_KEY ?? "",
  elevenLabsSttModel: process.env.ELEVENLABS_STT_MODEL ?? "scribe_v3",
  /** Turns voice notes into text (Groq speech-to-text). Used when ElevenLabs is not set up or fails. Empty disables it. */
  groqTranscribeModel: process.env.GROQ_TRANSCRIBE_MODEL ?? "whisper-large-v3",
  /** Language hint for voice notes (ISO code). Empty lets the model detect the language. */
  transcribeLanguage: process.env.TRANSCRIBE_LANGUAGE ?? "ka",
  /** Largest voice note the bot downloads and transcribes. */
  maxAudioBytes: num("MAX_AUDIO_BYTES", 5_000_000),
  llmProvider: pickProvider(process.env.LLM_PROVIDER, process.env.GROQ_API_KEY, process.env.ANTHROPIC_API_KEY),
  solanaMode: (process.env.SOLANA_MODE === "devnet" ? "devnet" : "simulated") as "devnet" | "simulated",
  solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
  stripe: stripeConfig(),
  /** Tink pay by bank (sandbox app with Italian demo banks). Off when the client id/secret are missing. */
  tink: {
    clientId: process.env.TINK_CLIENT_ID || "",
    clientSecret: process.env.TINK_CLIENT_SECRET || "",
    market: process.env.TINK_MARKET || "IT",
    destinationIban: process.env.TINK_DESTINATION_IBAN || "NL91ABNA0417164300",
  },
  /** EUR -> EURC on-ramp: "circle" (Circle Mint API, sandbox key = devnet) or "test-token" (our own tEURC). */
  rampProvider: (process.env.RAMP_PROVIDER === "circle" ? "circle" : "test-token") as "circle" | "test-token",
  circle: {
    apiKey: circleKey(process.env.CIRCLE_API_KEY),
    recipientAddressId: process.env.CIRCLE_RECIPIENT_ADDRESS_ID || "",
  },
  /** Crypto-leg cost assumptions (see docs/ARCHITECTURE.md). Real numbers come from partner contracts. */
  onrampFeePct: num("ONRAMP_FEE_PCT", 0), // Circle Mint: EUR->EURC 1:1 for business accounts
  exchangeSpreadPct: num("EXCHANGE_SPREAD_PCT", 0.5), // Georgian exchange's spread vs the NBG rate (assumption)
  payoutFeeGel: num("PAYOUT_FEE_GEL", 0), // Georgian bank payout fee per transfer (assumption)
  /** How long a payment link works. The rate lock inside it is quoteTtlMinutes and can be refreshed within this window. */
  payLinkTtlMinutes: num("PAY_LINK_TTL_MINUTES", 30),
  whatsapp: {
    enabled: process.env.WHATSAPP_ENABLED === "true",
    recipientTemplate: process.env.WHATSAPP_RECIPIENT_TEMPLATE || "ontetri_transfer_update",
    templateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "ka",
    templateApproved: process.env.WHATSAPP_TEMPLATE_APPROVED === "true",
    token: process.env.WHATSAPP_TOKEN || "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "",
    /** Meta app secret (App settings → Basic). When set, webhook calls without a valid signature are refused. */
    appSecret: process.env.WHATSAPP_APP_SECRET || "",
    /** Messages one phone may send per minute before the bot pauses replies to it. */
    perMinuteLimit: num("WHATSAPP_PER_MINUTE_LIMIT", 20),
    /** The bot's number for "back to WhatsApp" links, digits only (wa.me format). */
    /** WhatsApp number of the person who answers "ოპერატორი" chats, e.g. +995599123456. Empty = no hand-off. */
    operatorPhone: (process.env.OPERATOR_PHONE || "").replace(/[^\d+]/g, ""),
    displayNumber: (process.env.WHATSAPP_DISPLAY_NUMBER || "15551504423").replace(/\D/g, ""),
  },
  dataDir: process.env.DATA_DIR || ".data",
  /** When set, the simulator, admin screen and their APIs ask for this password (HTTP Basic, any user name). Set it on any public host. */
  adminPassword: process.env.ADMIN_PASSWORD || "",
  /** Pause between pipeline steps so the demo audience can follow along. */
  pipelineDelayMs: num("PIPELINE_DELAY_MS", 1200),
};
