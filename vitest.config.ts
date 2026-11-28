import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { DATA_DIR: ".data-test", PIPELINE_DELAY_MS: "0", ANTHROPIC_API_KEY: "", GROQ_API_KEY: "", LLM_PROVIDER: "rules", STRIPE_PUBLISHABLE_KEY: "", STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "", MARKET_DATA: "off", RAMP_PROVIDER: "test-token", CIRCLE_API_KEY: "", TINK_CLIENT_ID: "", TINK_CLIENT_SECRET: "", SOLANA_MODE: "simulated", WHATSAPP_ENABLED: "false", FALLBACK_EUR_GEL: "3.10" },
    fileParallelism: false,
    // website/ is the Lovable site with its own tests and config
    exclude: ["**/node_modules/**", "website/**", "project/**"],
  },
});
