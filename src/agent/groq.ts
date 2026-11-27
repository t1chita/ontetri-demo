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
let jsonSchemaUnsupported = false;

export function _resetGroqState() {
  jsonSchemaUnsupported = false;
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

async function call(text: string, ctx: AgentContext, mode: "json_schema" | "json_object", fetchImpl: typeof fetch) {
  const system =
    mode === "json_object"
      ? `${SYSTEM_PROMPT}\n\nAnswer with one JSON object only, matching this JSON Schema:\n${JSON.stringify(intentJsonSchema)}`
      : SYSTEM_PROMPT;
  return fetchImpl(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.groqModel,
      temperature: 0,
      // gpt-oss models reason before answering; "low" keeps latency and token use down.
      ...(config.groqModel.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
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

/** Extracts the intent with a Groq-hosted model. Throws on any error; the caller falls back to rules. */
export async function parseWithGroq(text: string, ctx: AgentContext, fetchImpl: typeof fetch = fetch): Promise<Intent> {
  if (!jsonSchemaUnsupported) {
    const res = await call(text, ctx, "json_schema", fetchImpl);
    if (res.ok) return intentFromCompletion(await res.json());
    const err = await res.text();
    // 400 means this model doesn't do structured outputs (or rejected the schema): retry in JSON mode.
    if (res.status !== 400) throw new Error(`Groq HTTP ${res.status}: ${err.slice(0, 300)}`);
    jsonSchemaUnsupported = true;
    console.warn(`Groq model ${config.groqModel} rejected json_schema, using json_object: ${err.slice(0, 200)}`);
  }
  const res = await call(text, ctx, "json_object", fetchImpl);
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return intentFromCompletion(await res.json());
}
