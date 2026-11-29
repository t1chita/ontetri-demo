import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "test", live: false })) }));
import fs from "node:fs";
import path from "node:path";
import { config } from "../src/config.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { quality, scrubSample } from "../src/support/metrics.js";

const OP = "+995577000111", NANA = "+393331234567", GIO = "+393339998877";
const savedOp = config.whatsapp.operatorPhone;
const report = (days = 7) => quality.report(days, store);

beforeEach(() => { store.reset(); bus.clear(); quality.reset(); config.whatsapp.operatorPhone = OP; });
afterEach(() => { config.whatsapp.operatorPhone = savedOp; });

describe("conversation quality numbers", () => {
  it("counts how often the bot did not understand and keeps the message for review", async () => {
    await handleIncoming(NANA, "გამარჯობა");
    await handleIncoming(NANA, "რა ამინდია დღეს");
    await handleIncoming(GIO, "რა ამინდია დღეს");
    await handleIncoming(GIO, "300 ევრო ანას");
    const r = report();
    expect(r.messages).toBe(4);
    expect(r.people).toBe(2);
    expect(r.notUnderstood).toBe(2);
    expect(r.notUnderstoodRate).toBe(50);
    expect(r.topMissed[0]).toMatchObject({ text: "რა ამინდია დღეს", count: 2 });
  });
  it("counts people who asked for an operator", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    await handleIncoming(GIO, "გამარჯობა");
    await handleIncoming(NANA, "ბოტი");
    await handleIncoming(NANA, "ოპერატორი"); // the same person asking twice is one person, two requests
    const r = report();
    expect(r.handoffs).toBe(2);
    expect(r.handoffPeople).toBe(1);
    expect(r.handoffRate).toBe(50);
    config.whatsapp.operatorPhone = "";
    await handleIncoming(GIO, "ოპერატორი");
    expect(report().handoffNoOperator).toBe(1);
  });
  it("follows a transfer from start to payment link", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "599 12 34 56");
    await handleIncoming(NANA, "ლარი");
    expect(report().funnel).toEqual({ started: 1, priced: 1, confirmed: 0, paid: 0 });
    await handleIncoming(NANA, "btn_confirm");
    expect(report().funnel).toEqual({ started: 1, priced: 1, confirmed: 1, paid: 0 });
    [...store.orders.values()][0]!.status = "paid";
    expect(report().funnel.paid).toBe(1);
  });
  it("shows the step where a transfer was dropped after 30 minutes of silence", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    expect(report().abandoned).toEqual({});
    store.user(NANA).lastSeenAt = new Date(Date.now() - 31 * 60_000).toISOString();
    expect(report().abandoned).toEqual({ need_recipient_phone: 1 });
    await handleIncoming(NANA, "გამარჯობა"); // coming back clears the stale draft; it is still counted once
    expect(report().abandoned).toEqual({ need_recipient_phone: 1 });
  });
  it("counts a transfer cancelled at the price", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "599 12 34 56");
    await handleIncoming(NANA, "ლარი");
    await handleIncoming(NANA, "btn_cancel");
    expect(report().abandoned).toEqual({ awaiting_confirm: 1 });
  });
  it("counts confirmed transfers whose payment link ran out", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "599 12 34 56");
    await handleIncoming(NANA, "ლარი");
    await handleIncoming(NANA, "btn_confirm");
    expect(report().unpaidOrders).toBe(0);
    [...store.orders.values()][0]!.payLinkExpiresAt = new Date(Date.now() - 60_000).toISOString();
    expect(report().unpaidOrders).toBe(1);
  });
  it("leaves older days out of a shorter period", async () => {
    quality.track("message", new Date(Date.now() - 3 * 86_400_000));
    quality.track("message");
    expect(report(1).messages).toBe(1);
    expect(report(7).messages).toBe(2);
  });
});

describe("what the quality log stores", () => {
  it("masks card numbers and phone numbers in samples", () => {
    expect(scrubSample("ბარათი 4242 4242 4242 4242 cvv 123")).not.toMatch(/\d{3}/);
    expect(scrubSample("დამირეკეთ +39 333 123 4567")).toBe("დამირეკეთ •••");
    expect(scrubSample("300 ევრო")).toBe("300 ევრო");
  });
  it("never writes a customer's phone number to disk", async () => {
    await handleIncoming(NANA, "რა ამინდია დღეს");
    const saved = fs.readFileSync(path.join(config.dataDir, "quality.json"), "utf8");
    expect(saved).not.toContain(NANA.slice(1));
    expect(saved).toContain("რა ამინდია დღეს");
  });
});
