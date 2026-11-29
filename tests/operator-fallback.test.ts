import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "test", live: false })) }));
import { config } from "../src/config.js";
import { parseWithGroq, _resetGroqState } from "../src/agent/groq.js";
import { emptyIntent, AgentContext } from "../src/agent/intent.js";
import { handleIncoming } from "../src/conversation.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { inHandoff } from "../src/support/handoff.js";
import { buildQuote } from "../src/domain/fees.js";
const OP = "+995577000111", CUSTOMER = "+393331234567";
const ctx: AgentContext = { step: "idle", knownRecipients: [], recentChat: [] };
const saved = { model: config.groqModel, fallback: config.groqFallbackModel, op: config.whatsapp.operatorPhone, provider: config.llmProvider, key: config.groqKey };
const response = (status = 200) => new Response(JSON.stringify(status === 200 ? { choices: [{ message: { content: JSON.stringify({ ...emptyIntent("send_money"), amount_eur: 200 }) } }] } : { error: "rate_limit_exceeded" }), { status, headers: { "Retry-After": "120" } });
beforeEach(() => { store.reset(); bus.clear(); _resetGroqState(); config.whatsapp.operatorPhone = OP; config.groqModel = "openai/gpt-oss-120b"; config.groqFallbackModel = "openai/gpt-oss-20b"; });
afterEach(() => { config.groqModel = saved.model; config.groqFallbackModel = saved.fallback; config.whatsapp.operatorPhone = saved.op; config.llmProvider = saved.provider; config.groqKey = saved.key; vi.restoreAllMocks(); });
describe("confirmed Groq rate-limit fallback", () => {
  it("uses a different model on 429 and skips the limited primary during Retry-After", async () => {
    const models: string[] = [];
    const mock: typeof fetch = async (_input, init) => { const body = JSON.parse(String(init?.body)); models.push(body.model); return response(body.model === "openai/gpt-oss-120b" ? 429 : 200); };
    expect((await parseWithGroq("same as last time, but 200", ctx, mock)).amount_eur).toBe(200);
    await parseWithGroq("200", ctx, mock);
    expect(models).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "openai/gpt-oss-20b"]);
  });
  it("does not replay ambiguous failures on another model", async () => {
    const mock = vi.fn<typeof fetch>().mockResolvedValue(response(503));
    await expect(parseWithGroq("200", ctx, mock)).rejects.toThrow("503");
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("continues the chat offline when both models return 429", async () => {
    config.llmProvider = "groq"; config.groqKey = "fixture";
    const mock = vi.fn<typeof fetch>().mockImplementation(async () => response(429));
    vi.stubGlobal("fetch", mock);
    try {
      await handleIncoming(CUSTOMER, "200 ევრო ანას");
      expect(mock).toHaveBeenCalledTimes(2);
      expect(store.user(CUSTOMER).draft.amountCents).toBe(20000);
      expect(store.user(CUSTOMER).step).toBe("need_recipient_phone");
      expect(bus.lines.filter(l => l.direction === "out" && l.to === CUSTOMER)).toHaveLength(1);
    } finally { vi.unstubAllGlobals(); }
  });
});
describe("operator is also a customer", () => {
  it("joins an existing chat without a customer handoff request and preserves its draft", async () => {
    await handleIncoming(CUSTOMER, "200 ევრო ანას");
    const draft = structuredClone(store.user(CUSTOMER).draft);
    await handleIncoming(OP, `/join ${CUSTOMER}`);
    expect(inHandoff(store.user(CUSTOMER))).toBe(true);
    const count = bus.lines.filter(l => l.direction === "out" && l.to === CUSTOMER).length;
    await handleIncoming(CUSTOMER, "599 12 34 56");
    expect(bus.lines.filter(l => l.direction === "out" && l.to === CUSTOMER)).toHaveLength(count);
    expect(store.user(CUSTOMER).draft).toEqual(draft);
    await handleIncoming(OP, `/end ${CUSTOMER}`);
    expect(inHandoff(store.user(CUSTOMER))).toBe(false);
    expect(store.user(CUSTOMER).draft).toEqual(draft);
  });
  it("a number-prefixed reply itself takes over an existing chat", async () => {
    await handleIncoming(CUSTOMER, "გამარჯობა");
    await handleIncoming(OP, `${CUSTOMER} Hello`);
    expect(inHandoff(store.user(CUSTOMER))).toBe(true);
    expect(bus.lines.filter(l => l.direction === "out" && l.to === CUSTOMER)).toHaveLength(3);
  });
  it("ordinary messages from the operator still start their own transfer", async () => {
    await handleIncoming(OP, "200 ევრო ანას");
    expect(store.user(OP).draft.amountCents).toBe(20000);
    expect(store.user(OP).step).toBe("need_recipient_phone");
  });
  it("operator recipient can acknowledge a payout even with their own sender draft", async () => {
    store.recipients.set("rcp_ana", { id: "rcp_ana", ownerPhone: CUSTOMER, name: "ანა", phone: OP, inviteToken: "fixture", payout: { kind: "card", masked: "4242", bank: "TBC" } });
    store.orders.set("ord_test", { id: "ord_test", senderPhone: CUSTOMER, recipientId: "rcp_ana", status: "paid_out", createdAt: new Date().toISOString(), events: [], quote: buildQuote({ amountCents: 20000, payoutCurrency: "EUR", eurGel: 3.1, rateSource: "test", policy: { percent: 1, minCents: 100 }, ttlMinutes: 10 }) });
    await handleIncoming(OP, "100 ევრო გიორგის");
    const draft = structuredClone(store.user(OP).draft);
    await handleIncoming(OP, "მივიღე");
    expect(store.orders.get("ord_test")?.status).toBe("confirmed");
    expect(store.user(OP).draft).toEqual(draft);
    const before = store.orders.get("ord_test")?.events.length;
    await handleIncoming(OP, "btn_received");
    expect(store.orders.get("ord_test")?.events.length).toBe(before);
  });
  it("unknown destinations and self-join do not create or take over chats", async () => {
    await handleIncoming(OP, "/join +995599999999");
    expect(store.users.has("+995599999999")).toBe(false);
    await handleIncoming(OP, `/join ${OP}`);
    expect(inHandoff(store.user(OP))).toBe(false);
  });
});
