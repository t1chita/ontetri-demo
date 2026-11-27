import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { config } from "../config.js";
import { AgentContext, Intent, IntentSchema } from "./intent.js";
import { SYSTEM_PROMPT, userTurn } from "./prompt.js";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: config.anthropicKey }));

export async function parseWithClaude(text: string, ctx: AgentContext): Promise<Intent> {
  const response = await getClient().messages.parse({
    model: config.claudeModel,
    max_tokens: 2000,
    // Chat needs fast answers; extraction is simple.
    output_config: { effort: "low", format: zodOutputFormat(IntentSchema) },
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userTurn(text, ctx) }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`No intent parsed (stop_reason=${response.stop_reason})`);
  }
  return response.parsed_output;
}
