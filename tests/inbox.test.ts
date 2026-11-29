import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "test", live: false })) }));
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { app } from "../src/server.js";
import { config } from "../src/config.js";
import { store } from "../src/state.js";
import { Bus, bus } from "../src/channels/bus.js";
import { handleIncoming, operatorAction } from "../src/conversation.js";
import { handleIncomingImage } from "../src/support/images.js";
import { ImageReading } from "../src/agent/vision.js";
import { canReply, chatDetail, isChatImage, listChats } from "../src/support/inbox.js";
import { inHandoff } from "../src/support/handoff.js";
import { quality } from "../src/support/metrics.js";
import { ka } from "../src/copy.js";

const OP = "+995577000111", NANA = "+393331234567", GIO = "+393339998877";
const savedOp = config.whatsapp.operatorPhone;
const to = (phone: string) => bus.lines.filter((l) => l.direction === "out" && l.to === phone);
const blank: ImageReading = { kind: "other", confident: true, error_category: null, visible_text: null, amount: null, currency: null, date: null, reference: null, recipient_name: null, iban: null };
const photo = (kind: ImageReading["kind"]) => ({ fetchMedia: async () => ({ bytes: Buffer.from("img"), mime: "image/jpeg" }), read: async () => ({ reading: { ...blank, kind } }) });

async function call(method: string, url: string, body?: unknown, password?: string) {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (password !== undefined) headers.authorization = "Basic " + Buffer.from(`ops:${password}`).toString("base64");
    const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: await res.json().catch(() => null) };
  } finally {
    server.close();
  }
}
const chatUrl = (phone: string, tail = "") => `/api/inbox/chats/${encodeURIComponent(phone)}${tail}`;

beforeEach(() => { store.reset(); bus.clear(); quality.reset(); config.whatsapp.operatorPhone = OP; });
afterEach(() => { config.whatsapp.operatorPhone = savedOp; (config as { adminPassword: string }).adminPassword = ""; config.whatsapp.enabled = false; });

describe("the operator inbox list", () => {
  it("puts a customer who is waiting for a person first", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    await handleIncoming(NANA, "ფული ჩამომეჭრა");
    await handleIncoming(GIO, "გამარჯობა");
    const chats = listChats();
    expect(chats.map((c) => c.phone)).toEqual([NANA, GIO]);
    expect(chats[0]).toMatchObject({ handoff: true, waiting: true, lastText: "ფული ჩამომეჭრა" });
    expect(chats[1]).toMatchObject({ handoff: false, waiting: false });
  });
  it("keeps messages to and commands from the operator's own WhatsApp out of the chats", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    await handleIncoming(OP, `${NANA} გამარჯობა`);
    expect(listChats().map((c) => c.phone)).toEqual([NANA]);
    expect(chatDetail(NANA)!.lines.at(-1)!.text).toBe(ka.operatorPrefix + "გამარჯობა");
    await handleIncoming(OP, "გამარჯობა"); // the operator's number is still an ordinary customer
    expect(listChats().map((c) => c.phone)).toContain(OP);
  });
  it("shows a customer's photo but never a card photo", async () => {
    await handleIncomingImage(NANA, { mediaId: "m-receipt" }, undefined, photo("other"));
    await handleIncomingImage(NANA, { mediaId: "m-card" }, undefined, photo("payment_card"));
    expect(isChatImage("m-receipt")).toBe(true);
    expect(isChatImage("m-card")).toBe(false);
    expect(isChatImage("m-unknown")).toBe(false);
    expect(chatDetail(NANA)!.lines.filter((l) => l.direction === "in").map((l) => l.image)).toEqual(["m-receipt", undefined]);
  });
  it("knows when WhatsApp's 24-hour reply window is closed", () => {
    config.whatsapp.enabled = true;
    bus.markWhatsApp(NANA);
    store.user(NANA).lastWhatsAppAt = new Date(Date.now() - 25 * 60 * 60_000).toISOString();
    expect(canReply(NANA)).toBe(false);
    store.user(NANA).lastWhatsAppAt = new Date(Date.now() - 60_000).toISOString();
    expect(canReply(NANA)).toBe(true);
  });
});

describe("answering from the inbox", () => {
  it("pauses the bot, sends the reply as the operator and sends no WhatsApp acknowledgement", async () => {
    await handleIncoming(NANA, "გამარჯობა");
    const opBefore = to(OP).length;
    const res = await call("POST", chatUrl(NANA, "/reply"), { text: "გამარჯობა, რით დაგეხმაროთ?" });
    expect(res.status).toBe(200);
    expect(res.body.delivered).toBe(true);
    expect(inHandoff(store.user(NANA))).toBe(true);
    expect(to(NANA).slice(-2).map((l) => l.text)).toEqual([ka.operatorJoined, ka.operatorPrefix + "გამარჯობა, რით დაგეხმაროთ?"]);
    expect(to(OP)).toHaveLength(opBefore);
    const botBefore = to(NANA).length;
    await handleIncoming(NANA, "300 ევრო ანას"); // the bot stays quiet while a person is in the chat
    expect(to(NANA)).toHaveLength(botBefore);
    expect(store.user(NANA).draft).toEqual({});
  });
  it("gives the chat back to the bot", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    const res = await call("POST", chatUrl(NANA, "/end"));
    expect(res.status).toBe(200);
    expect(inHandoff(store.user(NANA))).toBe(false);
    expect(to(NANA).at(-1)!.text).toBe(ka.operatorEnded);
  });
  it("refuses an empty reply and a number that never wrote", async () => {
    await handleIncoming(NANA, "გამარჯობა");
    expect((await call("POST", chatUrl(NANA, "/reply"), { text: "   " })).status).toBe(400);
    expect((await call("POST", chatUrl("+393330000000", "/reply"), { text: "hi" })).status).toBe(404);
    expect((await call("POST", chatUrl(NANA, "/delete"))).status).toBe(404);
  });
  it("still acknowledges on WhatsApp when the operator answers from WhatsApp", async () => {
    await handleIncoming(NANA, "გამარჯობა");
    await operatorAction({ kind: "reply", to: NANA, text: "გისმენთ" });
    expect(to(OP).at(-1)!.text).toBe(ka.opSent(NANA));
  });
  it("is locked behind the operator password", async () => {
    (config as { adminPassword: string }).adminPassword = "s3cret";
    await handleIncoming(NANA, "გამარჯობა");
    expect((await call("GET", "/api/inbox/chats")).status).toBe(401);
    expect((await call("GET", chatUrl(NANA))).status).toBe(401);
    expect((await call("POST", chatUrl(NANA, "/reply"), { text: "hi" })).status).toBe(401);
    expect((await call("GET", "/api/inbox/media/m1")).status).toBe(401);
    expect((await call("GET", "/api/admin/quality")).status).toBe(401);
    expect((await call("GET", "/api/inbox/chats", undefined, "s3cret")).status).toBe(200);
    expect(to(NANA).some((l) => l.text.includes("hi"))).toBe(false);
  });
});

describe("chat history after a restart", () => {
  it("is read back from disk with message numbering continued", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ontetri-chat-")), "chat.json");
    const first = new Bus(file);
    first.record("in", { to: NANA, text: "გამარჯობა" });
    first.record("out", { to: NANA, text: "პასუხი" });
    first.flush();
    const second = new Bus(file);
    expect(second.lines.map((l) => l.text)).toEqual(["გამარჯობა", "პასუხი"]);
    expect(second.record("in", { to: NANA, text: "ახალი" }).id).toBe(3);
  });
});
