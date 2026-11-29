import { z } from "zod";
import { config } from "../config.js";
import { AgentContext, Intent, IntentSchema } from "./intent.js";
import { SYSTEM_PROMPT, userTurn } from "./prompt.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

/** JSON Schema for the intent, in the shape OpenAI-compatible strict mode expects. */
const intentJsonSchema = (() => {
  const { $schema, ...schema } = z.toJSONSchema(IntentSchema) as Record<string, unknown>;
  void $schema;
  return schema;
})();

// Remembers that the current model rejected json_schema, so later calls skip straight to json_object.
const jsonSchemaUnsupported = new Set<string>();
const cooldowns = new Map<string, number>();

export function _resetGroqState() {
  jsonSchemaUnsupported.clear();
  cooldowns.clear();
}

/** Pulls an Intent out of an OpenAI-compatible chat completion body. Throws if missing or invalid. */
export function intentFromCompletion(body: unknown): Intent {
  const content = (body as { choices?: { message?: { content?: string | null } }[] })?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Groq returned no content");
  // Some models wrap JSON in ```json fences even in JSON mode.
  const raw = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  const parsed = IntentSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new Error(`Groq output failed validation: ${parsed.error.issues[0]?.message}`);
  return parsed.data;
}

async function call(text: string, ctx: AgentContext, mode: "json_schema" | "json_object", fetchImpl: typeof fetch, model: string) {
  const system =
    mode === "json_object"
      ? `${SYSTEM_PROMPT}\n\nAnswer with one JSON object only, matching this JSON Schema:\n${JSON.stringify(intentJsonSchema)}`
      : SYSTEM_PROMPT;
  return fetchImpl(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      // gpt-oss models reason before answering; "low" keeps latency and token use down.
      ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: userTurn(text, ctx) },
      ],
      response_format:
        mode === "json_schema"
          ? { type: "json_schema", json_schema: { name: "intent", strict: true, schema: intentJsonSchema } }
          : { type: "json_object" },
    }),
    signal: AbortSignal.timeout(10_000),
  });
}

/** A confirmed 429 has not executed inference: try one different Groq model, never replay an unknown outcome. */
export async function parseWithGroq(text: string, ctx: AgentContext, fetchImpl: typeof fetch = fetch): Promise<Intent> {
  const models = [...new Set([config.groqModel, config.groqFallbackModel].filter(Boolean))];
  for (const model of models) {
    if ((cooldowns.get(model) ?? 0) > Date.now()) continue;
    let mode: "json_schema" | "json_object" = jsonSchemaUnsupported.has(model) ? "json_object" : "json_schema";
    let res = await call(text, ctx, mode, fetchImpl, model);
    if (res.status === 400 && mode === "json_schema") {
      // Consume the rejection before a new, corrected request. Capability is cached per model.
      await res.text();
      jsonSchemaUnsupported.add(model);
      mode = "json_object";
      res = await call(text, ctx, mode, fetchImpl, model);
    }
    if (res.ok) {
      if (model !== config.groqModel) console.info(`[groq] rate-limit fallback: ${model}`);
      return intentFromCompletion(await res.json());
    }
    const err = await res.text();
    if (res.status !== 429) throw new Error(`Groq HTTP ${res.status}: ${err.slice(0, 300)}`);
    const retry = res.headers.get("retry-after");
    const seconds = retry === null ? NaN : Number(retry);
    const until = Number.isFinite(seconds) ? Date.now() + Math.max(1, seconds) * 1000 : Date.parse(retry ?? "");
    cooldowns.set(model, Number.isFinite(until) ? until : Date.now() + 60_000);
    console.warn(`[groq] ${model} rate limited; trying the next configured model`);
  }
  throw new Error("Groq HTTP 429: all configured models are rate limited; using offline understanding");
}
