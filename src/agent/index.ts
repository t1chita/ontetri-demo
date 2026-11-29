import { config, LlmProvider } from "../config.js";
import { parseWithClaude } from "./claude.js";
import { parseWithGroq } from "./groq.js";
import { isGreetingWord, numberWordsToDigits, parseWithRules } from "./rules.js";
import { AgentContext, Intent } from "./intent.js";

export interface Understood {
  intent: Intent;
  engine: LlmProvider;
}

/** "groq (openai/gpt-oss-120b)", "claude (claude-haiku-5-5)" or "rules". */
export function describeProvider(provider: LlmProvider = config.llmProvider): string {
  if (provider === "groq") return `groq (${config.groqModel})${config.groqKey ? "" : " — GROQ_API_KEY missing, using rules"}`;
  if (provider === "claude") return `claude (${config.claudeModel})${config.anthropicKey ? "" : " — ANTHROPIC_API_KEY missing, using rules"}`;
  return "rules (offline parser)";
}

/** Uses the configured LLM (LLM_PROVIDER); falls back to the rule parser on any error. */
export async function understand(text: string, ctx: AgentContext): Promise<Understood> {
  const provider = config.llmProvider;
  // Receipt acknowledgements and restart commands must work even while the model is unavailable.
  const rules = parseWithRules(text, ctx);
  if (["received", "repeat_last", "ask_fees", "ask_limits", "ask_timing"].includes(rules.intent) || /^(ახალი|თავიდან|ახლიდან|restart|\/start|start|tavidan|axali)[.!?\s]*$/i.test(text.trim())) {
    return { intent: rules, engine: "rules" };
  }
  if (!text.startsWith("btn_")) {
    // Number words become digits before the model sees them ("ორასი" -> "200"); models misread them.
    const normalized = numberWordsToDigits(text);
    try {
      let llm: Understood | null = null;
      if (provider === "groq" && config.groqKey) llm = { intent: await parseWithGroq(normalized, ctx), engine: "groq" };
      if (provider === "claude" && config.anthropicKey) llm = { intent: await parseWithClaude(normalized, ctx), engine: "claude" };
      if (llm) {
        // Safety net: a greeting ("ზდრასტი") is never the recipient. Use the rule parser's name instead.
        const name = llm.intent.recipient_name;
        if (name) {
          const rulesName = parseWithRules(text, ctx).recipient_name;
          if (isGreetingWord(name)) llm.intent.recipient_name = rulesName;
          // Models sometimes drop the surname ("ნიკა ჩიტაშვილს" -> "ნიკა"); keep the full name the rules found.
          else if (rulesName?.startsWith(name + " ")) llm.intent.recipient_name = rulesName;
        }
        return llm;
      }
    } catch (err) {
      console.warn(`${provider} parse failed, using rules:`, (err as Error).message);
    }
  }
  return { intent: parseWithRules(text, ctx), engine: "rules" };
}
