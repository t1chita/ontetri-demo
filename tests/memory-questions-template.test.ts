import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.2, source: "test", live: false })) }));
import { config } from "../src/config.js";
import { handleIncoming } from "../src/conversation.js";
import { store } from "../src/state.js";
import { Store } from "../src/domain/store.js";
import { bus } from "../src/channels/bus.js";
import { buildQuote, calcFee, cardExtraCents } from "../src/domain/fees.js";
import { emptyIntent } from "../src/agent/intent.js";
import { parseWithRules } from "../src/agent/rules.js";
import { userTurn } from "../src/agent/prompt.js";
import { sendTemplate } from "../src/channels/whatsapp.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const S = "+393331234567", R = "+995599123456";
const saved = { enabled: config.whatsapp.enabled, approved: config.whatsapp.templateApproved, template: config.whatsapp.recipientTemplate, lang: config.whatsapp.templateLanguage, provider: config.llmProvider };
beforeEach(() => { store.reset(); bus.clear(); config.llmProvider = "rules"; config.whatsapp.enabled = false; config.whatsapp.templateApproved = true; config.whatsapp.recipientTemplate = "ontetri_transfer_update"; config.whatsapp.templateLanguage = "ka"; });
afterEach(() => { config.whatsapp.enabled = saved.enabled; config.whatsapp.templateApproved = saved.approved; config.whatsapp.recipientTemplate = saved.template; config.whatsapp.templateLanguage = saved.lang; config.llmProvider = saved.provider; vi.unstubAllGlobals(); });
function seed(fixed = false) {
  store.recipients.set("rcp_ana", { id: "rcp_ana", ownerPhone: S, name: "ანა", phone: R, inviteToken: "fixture", payout: { kind: "card", masked: "4242", bank: "TBC" } });
  store.orders.set("ord_previous", { id: "ord_previous", senderPhone: S, recipientId: "rcp_ana", status: "confirmed", createdAt: "2026-11-28T00:00:00Z", events: [], quote: buildQuote({ ...(fixed ? { targetGelCents: 93000 } : { amountCents: 30000 }), payoutCurrency: "GEL", eurGel: 3.1, rateSource: "old", policy: { percent: 1, minCents: 100 }, ttlMinutes: 10, now: new Date("2026-11-28T00:00:00Z") }) });
}
describe("last transfer memory", () => {
  it("same as last time but 200 keeps recipient and currency, gets a fresh quote, and leaves the settled order unchanged", async () => {
    seed(); const old = JSON.stringify(store.orders.get("ord_previous"));
    await handleIncoming(S, "same as last time, but 200");
    expect(store.user(S).draft).toMatchObject({ amountCents: 20000, recipientId: "rcp_ana", payoutCurrency: "GEL", quote: { rate: 3.2, payoutCents: 64000 } });
    expect(store.user(S).step).toBe("awaiting_confirm");
    expect(JSON.stringify(store.orders.get("ord_previous"))).toBe(old);
    expect(store.orders.size).toBe(1);
  });
  it("repeat exact-lari transfer preserves the lari target at the new exchange rate", async () => {
    seed(true); await handleIncoming(S, "იგივე");
    expect(store.user(S).draft.quote).toMatchObject({ fixedPayout: true, payoutCents: 93000, rate: 3.2 });
  });
  it("explicit replacement amount in lari wins", async () => {
    seed(); await handleIncoming(S, "იგივე, მაგრამ 200 ლარი");
    expect(store.user(S).draft.quote?.payoutCents).toBe(20000);
  });
  it("new named recipient replaces the saved recipient without creating an order", async () => {
    seed(); await handleIncoming(S, "იგივე 200 ევრო გიორგის");
    expect(store.user(S).draft).toMatchObject({ amountCents: 20000, newRecipientName: "გიორგი" });
    expect(store.user(S).draft.recipientId).toBeUndefined();
    expect(store.user(S).step).toBe("need_recipient_phone");
    expect(store.orders.size).toBe(1);
  });
});
describe("grounded service questions", () => {
  it.each(["200 ევროზე რა საკომისიოა?", "რამდენი ღირს 200 ევროს გაგზავნა?", "what is the fee for 200 euros?"])("fee question never changes draft: %s", async (text) => {
    const u = store.user(S); u.step = "need_recipient_phone"; u.draft = { amountCents: 30000, newRecipientName: "ანა" };
    const before = structuredClone(u.draft);
    expect(parseWithRules(text, { step: u.step, knownRecipients: [], recentChat: [] })).toEqual(emptyIntent("ask_fees"));
    await handleIncoming(S, text); expect(u.draft).toEqual(before); expect(u.step).toBe("need_recipient_phone");
    // Same policy as payment quotes, not model-provided values.
    expect(calcFee(20000, { percent: config.feePercent, minCents: 100 })).toBe(200);
    expect(cardExtraCents({ amountCents: 20000 }, config.cardExtraPercent)).toBe(200);
  });
  it("limits and timing questions route correctly for a recipient too", async () => {
    seed(); await handleIncoming(R, "მაქსიმუმ რამდენი შემიძლია გავაგზავნო?");
    expect(parseWithRules("მაქსიმუმ რამდენი შემიძლია გავაგზავნო?", { step: "idle", knownRecipients: [], recentChat: [] }).intent).toBe("ask_limits");
    expect(store.user(R).draft).toEqual({});
    expect(parseWithRules("რამდენ ხანში ირიცხება თანხა?", { step: "idle", knownRecipients: [], recentChat: [] }).intent).toBe("ask_timing");
    await handleIncoming(R, "რამდენ ხანში ირიცხება თანხა?");
    expect(store.user(R).step).toBe("idle");
  });
  it("sends complete historical context to the existing model", () => {
    const history = Array.from({ length: 12 }, (_, n) => ({ role: "user" as const, text: `message ${n}` }));
    const turn = userTurn("200", { step: "idle", knownRecipients: [], recentChat: history });
    expect(turn).toContain("message 0"); expect(turn).toContain("message 11");
  });
});
describe("approved Georgian template and recipient window", () => {
  it("sends the configured ka utility template, not hello_world", async () => {
    const bodies: Record<string, unknown>[] = [];
    const mock: typeof fetch = async (_url, init) => { bodies.push(JSON.parse(String(init?.body))); return new Response("{}"); };
    await sendTemplate(R, undefined, undefined, mock);
    expect(bodies[0]).toMatchObject({ type: "template", template: { name: "ontetri_transfer_update", language: { code: "ka" } } });
  });
  it("does not call Meta before approval", async () => {
    config.whatsapp.templateApproved = false;
    const mock = vi.fn<typeof fetch>();
    await expect(sendTemplate(R, undefined, undefined, mock)).rejects.toThrow("not marked approved");
    expect(mock).not.toHaveBeenCalled();
  });
  it("queues invite, reminder, and payout outside 24h; one template, then sends details after the recipient replies", async () => {
    config.whatsapp.enabled = true;
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return new Response("{}"); });
    for (const text of ["invite", "reminder", "payout"]) await bus.send({ to: R, text, recipientNotification: true });
    expect(bodies).toHaveLength(1); expect(bodies[0]?.['type']).toBe("template");
    expect(store.user(R).pendingRecipientMessages).toHaveLength(3);
    await bus.flushRecipientMessages(R); expect(bodies).toHaveLength(1); // a template does not open the window
    store.user(R).lastWhatsAppAt = new Date().toISOString();
    await bus.flushRecipientMessages(R);
    expect(bodies).toHaveLength(4);
    expect(store.user(R).pendingRecipientMessages).toHaveLength(0);
    await bus.flushRecipientMessages(R); expect(bodies).toHaveLength(4);
  });
  it("pending recipient details and inbound window survive store reload", () => {
    const dir = mkdtempSync(join(tmpdir(), "ontetri-template-"));
    const data = config.dataDir;
    try {
      config.dataDir = dir; const first = Store.open(); const user = first.user(R);
      user.pendingRecipientMessages = [{ to: R, text: "invite", recipientNotification: true }];
      user.lastWhatsAppAt = "2026-11-29T00:00:00Z"; first.save();
      expect(Store.open().user(R).pendingRecipientMessages).toHaveLength(1);
      expect(Store.open().user(R).lastWhatsAppAt).toBe("2026-11-29T00:00:00Z");
    } finally { config.dataDir = data; rmSync(dir, { recursive: true }); }
  });
  it("an ambiguous detail-send outcome is retained for review and not replayed on the next message", async () => {
    const u = store.user(R); u.lastWhatsAppAt = new Date().toISOString(); u.pendingRecipientMessages = [{ to: R, text: "payout", recipientNotification: true }];
    const mock = vi.fn<typeof fetch>().mockRejectedValue(new Error("connection lost")); vi.stubGlobal("fetch", mock);
    await bus.flushRecipientMessages(R); await bus.flushRecipientMessages(R);
    expect(mock).toHaveBeenCalledTimes(1); expect(u.uncertainRecipientMessages).toHaveLength(1);
    expect(u.pendingRecipientMessages).toHaveLength(0);
  });
});
