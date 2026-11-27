import { beforeEach, describe, expect, it, vi } from "vitest";
import { pickProvider } from "../src/config.js";
import { _resetGroqState, intentFromCompletion, parseWithGroq } from "../src/agent/groq.js";
import { AgentContext } from "../src/agent/intent.js";

const ctx: AgentContext = { step: "idle", knownRecipients: [], recentChat: [] };

const completion = (content: string) => ({ choices: [{ message: { role: "assistant", content } }] });
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const ANA = {
  intent: "send_money",
  amount_eur: 300,
  amount_gel: null,
  recipient_name: "ანა",
  recipient_phone: "+995599123456",
  payout_currency: null,
  destination_country: null,
};

describe("LLM provider choice", () => {
  it("uses LLM_PROVIDER when it is valid, in any case", () => {
    expect(pickProvider("claude", "gsk", "sk")).toBe("claude");
    expect(pickProvider(" Rules ", "gsk", "sk")).toBe("rules");
    expect(pickProvider("groq", "", "")).toBe("groq");
  });

  it("chooses Groq, then Claude, then rules when LLM_PROVIDER is empty or unknown", () => {
    expect(pickProvider("", "gsk", "sk")).toBe("groq");
    expect(pickProvider(undefined, "", "sk")).toBe("claude");
    expect(pickProvider(undefined, "", "")).toBe("rules");
    expect(pickProvider("gemini", "", "sk")).toBe("claude");
  });
});

describe("Groq response mapping", () => {
  beforeEach(() => _resetGroqState());

  it("maps a chat completion to a validated intent", () => {
    expect(intentFromCompletion(completion(JSON.stringify(ANA)))).toEqual(ANA);
  });

  it("accepts JSON wrapped in code fences", () => {
    expect(intentFromCompletion(completion("```json\n" + JSON.stringify(ANA) + "\n```")).amount_eur).toBe(300);
  });

  it("rejects output that doesn't match the schema", () => {
    expect(() => intentFromCompletion(completion(JSON.stringify({ ...ANA, intent: "buy_pizza" })))).toThrow(/validation/);
    expect(() => intentFromCompletion({ choices: [] })).toThrow(/no content/);
  });

  it("sends a strict json_schema request at temperature 0", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(completion(JSON.stringify(ANA))));
    const intent = await parseWithGroq("300 ევრო ანას +995599123456", ctx, fetchMock as unknown as typeof fetch);
    expect(intent).toEqual(ANA);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(init.body as string);
    expect(body.temperature).toBe(0);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.schema.required).toContain("amount_eur");
  });

  it("falls back to json_object when the model rejects json_schema", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: { message: "json_schema not supported" } }, 400))
      .mockResolvedValueOnce(jsonResponse(completion(JSON.stringify(ANA))));
    const intent = await parseWithGroq("300 anas", ctx, fetchMock as unknown as typeof fetch);
    expect(intent.recipient_name).toBe("ანა");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).response_format).toEqual({ type: "json_object" });
  });

  it("throws on server errors so the caller can use the rule parser", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: "down" }, 503));
    await expect(parseWithGroq("hi", ctx, fetchMock as unknown as typeof fetch)).rejects.toThrow(/503/);
  });
});
