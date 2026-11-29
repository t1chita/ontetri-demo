import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "test", live: false })) }));
import { config } from "../src/config.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { buildPayload, fetchWhatsAppMedia, parseWebhook } from "../src/channels/whatsapp.js";
import { transcribe, transcriptFromBody, transcriptFromScribe } from "../src/agent/transcribe.js";
import { handleIncomingVoice } from "../src/support/voice.js";
import { inHandoff } from "../src/support/handoff.js";
import { quality } from "../src/support/metrics.js";
import { ka } from "../src/copy.js";

const OP = "+995577000111", NANA = "+393331234567";
const savedOp = config.whatsapp.operatorPhone;
const note = { mediaId: "audio-1" };
const fetchMedia = async () => ({ bytes: Buffer.from("ogg"), mime: "audio/ogg" });
const hearing = (text: string | null, confident = true) => ({ fetchMedia, transcribe: async () => (text === null ? null : { text, confident }) });
const to = (phone: string) => bus.lines.filter((l) => l.direction === "out" && l.to === phone);

beforeEach(() => { store.reset(); bus.clear(); quality.reset(); config.whatsapp.operatorPhone = OP; });
afterEach(() => { config.whatsapp.operatorPhone = savedOp; });

describe("voice notes arriving from WhatsApp", () => {
  const hook = (m: object) => ({ entry: [{ changes: [{ value: { messages: [{ from: "393331234567", id: "wamid.V", ...m }] } }] }] });
  it("keeps the voice note's media id", () => {
    expect(parseWebhook(hook({ type: "audio", audio: { id: "a1", mime_type: "audio/ogg; codecs=opus", voice: true } }))[0]).toMatchObject({ readable: false, audio: { mediaId: "a1" } });
    expect(parseWebhook(hook({ type: "sticker", sticker: { id: "s1" } }))[0]!.audio).toBeUndefined();
  });
  it("downloads audio only as audio, within the size limit", async () => {
    const meta = (body: object) => vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body)));
    await expect(fetchWhatsAppMedia("a1", meta({ url: "https://x", mime_type: "image/jpeg" }), "audio")).rejects.toThrow("Unsupported");
    await expect(fetchWhatsAppMedia("a1", meta({ url: "https://x", mime_type: "audio/ogg; codecs=opus", file_size: config.maxAudioBytes + 1 }), "audio")).rejects.toThrow("too large");
    await expect(fetchWhatsAppMedia("a1", meta({ url: "https://x", mime_type: "audio/ogg" }))).rejects.toThrow("Unsupported");
  });
  it("passes a recording on to the operator as an audio message", () => {
    expect(buildPayload({ to: OP, text: "x", audio: { mediaId: "a1" } })).toMatchObject({ type: "audio", audio: { id: "a1" } });
  });
});

describe("how sure the transcriber was", () => {
  it("trusts clear speech and distrusts silence or a low-confidence guess", () => {
    expect(transcriptFromBody({ text: " 300 ევრო ანას ", segments: [{ avg_logprob: -0.2, no_speech_prob: 0.01 }] })).toEqual({ text: "300 ევრო ანას", confident: true });
    expect(transcriptFromBody({ text: "მადლობა", segments: [{ avg_logprob: -0.3, no_speech_prob: 0.9 }] }).confident).toBe(false);
    expect(transcriptFromBody({ text: "რაღაც", segments: [{ avg_logprob: -1.6, no_speech_prob: 0.1 }] }).confident).toBe(false);
    expect(transcriptFromBody({ text: "  " }).confident).toBe(false);
  });
  it("reads the preferred transcriber's answer and its confidence", () => {
    expect(transcriptFromScribe({ text: "70 ევრო ანას", language_probability: 0.98, words: [{ type: "word", logprob: -0.1 }, { type: "spacing" }] })).toEqual({ text: "70 ევრო ანას", confident: true });
    expect(transcriptFromScribe({ text: "რაღაც", language_probability: 0.99, words: [{ type: "word", logprob: -2.4 }] }).confident).toBe(false);
    expect(transcriptFromScribe({ text: "" }).confident).toBe(false);
  });
  it("falls back to the second transcriber only when the first one fails", async () => {
    const down = async () => { throw new Error("HTTP 500"); };
    const backup = vi.fn(async () => ({ text: "70 ევრო", confident: true }));
    expect(await transcribe(Buffer.from("x"), "audio/ogg", [down, backup])).toEqual({ text: "70 ევრო", confident: true });
    const unsure = async () => ({ text: "რაღაც", confident: false });
    backup.mockClear();
    expect((await transcribe(Buffer.from("x"), "audio/ogg", [unsure, backup]))!.confident).toBe(false);
    expect(backup).not.toHaveBeenCalled();
  });
  it("returns nothing instead of guessing when transcription fails or is not set up", async () => {
    expect(await transcribe(Buffer.from("x"), "audio/ogg", async () => { throw new Error("HTTP 429"); })).toBeNull();
    expect(await transcribe(Buffer.from("x"), "audio/ogg")).toBeNull(); // no Groq key in tests
  });
});

describe("a voice note in the chat", () => {
  it("shows what was heard and continues like a typed message", async () => {
    await handleIncomingVoice(NANA, note, "ნანა", hearing("300 ევრო ანას"));
    expect(to(NANA)[0]!.text).toBe(ka.voiceHeard("300 ევრო ანას"));
    await handleIncoming(NANA, "btn_voice_amount_yes");
    expect(store.user(NANA).draft.amountCents).toBe(30000);
    expect(store.user(NANA).step).toBe("need_recipient_phone");
  });
  it("asks the customer to type when the recording is unclear, and changes nothing", async () => {
    await handleIncomingVoice(NANA, note, undefined, hearing("300 ევრო ანას", false));
    expect(to(NANA).map((l) => l.text)).toEqual([ka.voiceUnclear]);
    expect(store.user(NANA).step).toBe("idle");
    expect(store.user(NANA).draft).toEqual({});
  });
  it("asks the customer to type when the voice note cannot be transcribed", async () => {
    await handleIncomingVoice(NANA, note, undefined, hearing(null));
    expect(to(NANA).map((l) => l.text)).toEqual([ka.voiceUnavailable(true)]);
    await handleIncomingVoice(NANA, note, undefined, { fetchMedia: async () => { throw new Error("too large"); } });
    expect(to(NANA)).toHaveLength(2);
  });
  it("never confirms a price by voice: the customer must tap the button", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "599 12 34 56");
    await handleIncoming(NANA, "ლარი");
    expect(store.user(NANA).step).toBe("awaiting_confirm");
    await handleIncomingVoice(NANA, note, undefined, hearing("კი"));
    expect(store.orders.size).toBe(0);
    expect(store.user(NANA).step).toBe("awaiting_confirm");
    expect(to(NANA).at(-1)!.text).toBe(ka.voiceConfirmTap);
    await handleIncoming(NANA, "btn_confirm");
    expect(store.orders.size).toBe(1);
  });
  it("uses a spoken amount only after the customer confirms it with the button", async () => {
    await handleIncomingVoice(NANA, note, undefined, hearing("ოცდაათი ევრო ანას")); // said 70, heard 30
    expect(to(NANA).at(-1)!.text).toBe(ka.voiceAmountCheck("€30.00"));
    expect(store.user(NANA).draft.amountCents).toBeUndefined();
    expect(store.user(NANA).step).toBe("idle");
    await handleIncoming(NANA, "btn_voice_amount_no");
    expect(to(NANA).at(-1)!.text).toBe(ka.voiceAmountType);
    expect(store.user(NANA).draft.amountCents).toBeUndefined();
    await handleIncoming(NANA, "70 ევრო ანას");
    expect(store.user(NANA).draft.amountCents).toBe(7000);
  });
  it("does not let a misheard spoken correction change the amount already in the transfer", async () => {
    await handleIncoming(NANA, "70 ევრო ანას");
    await handleIncomingVoice(NANA, note, undefined, hearing("ორმოცდაათი ევრო"));
    expect(store.user(NANA).draft.amountCents).toBe(7000);
    await handleIncoming(NANA, "btn_voice_amount_yes");
    expect(store.user(NANA).draft.amountCents).toBe(5000);
  });
  it("drops an unconfirmed spoken amount when the customer writes something else", async () => {
    await handleIncomingVoice(NANA, note, undefined, hearing("ოცდაათი ევრო ანას"));
    await handleIncoming(NANA, "გამარჯობა");
    await handleIncoming(NANA, "btn_voice_amount_yes");
    expect(store.user(NANA).draft.amountCents).toBeUndefined();
  });
  it("masks a card number that was read out loud", async () => {
    await handleIncomingVoice(NANA, note, undefined, hearing("ჩემი ბარათია 4242 4242 4242 4242"));
    const shown = bus.lines.map((l) => l.text).join("\n") + JSON.stringify(store.user(NANA).history);
    expect(shown).not.toContain("4242 4242");
  });
  it("during an operator chat passes the text and the recording to the operator and stays quiet", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    const before = to(NANA).length;
    await handleIncomingVoice(NANA, note, undefined, hearing("ფული ჩამომეჭრა"));
    expect(to(NANA)).toHaveLength(before);
    expect(inHandoff(store.user(NANA))).toBe(true);
    const sent = to(OP).slice(-2);
    expect(sent[0]!.text).toBe(ka.opVoice(NANA, undefined, "ფული ჩამომეჭრა"));
    expect(sent[1]!.audio).toEqual({ mediaId: "audio-1" });
  });
});
