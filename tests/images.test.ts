import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/rates/nbg.js", () => ({ getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "test", live: false })) }));
import { config } from "../src/config.js";
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { buildPayload, fetchWhatsAppMedia, parseWebhook } from "../src/channels/whatsapp.js";
import { ImageReading, readImage } from "../src/agent/vision.js";
import { handleIncomingImage, scrubCardData, validIban } from "../src/support/images.js";
import { inHandoff } from "../src/support/handoff.js";
import { buildQuote } from "../src/domain/fees.js";
import { ka } from "../src/copy.js";

const OP = "+995577000111", NANA = "+393331234567";
const IBAN = "GE29NB0000000101904917"; // valid check digits
const savedOp = config.whatsapp.operatorPhone;
const blank: ImageReading = { kind: "other", confident: true, error_category: null, visible_text: null, amount: null, currency: null, date: null, reference: null, recipient_name: null, iban: null };
const photo = { mediaId: "media-1" };
const fetchMedia = async () => ({ bytes: Buffer.from("img"), mime: "image/jpeg" });
const seeing = (r: Partial<ImageReading> | null, verifyPayment = vi.fn(async () => {})) => ({ fetchMedia, read: async () => (r ? { reading: { ...blank, ...r } } : null), verifyPayment });
const to = (phone: string) => bus.lines.filter((l) => l.direction === "out" && l.to === phone);
const unpaidOrder = () =>
  store.orders.set("ord_1", { id: "ord_1", senderPhone: NANA, recipientId: "rcp_x", status: "awaiting_payment", createdAt: new Date().toISOString(), events: [], quote: buildQuote({ amountCents: 20000, payoutCurrency: "EUR", eurGel: 3.1, rateSource: "test", policy: { percent: 1, minCents: 100 }, ttlMinutes: 10 }) });

beforeEach(() => { store.reset(); bus.clear(); config.whatsapp.operatorPhone = OP; });
afterEach(() => { config.whatsapp.operatorPhone = savedOp; });

describe("photos arriving from WhatsApp", () => {
  const hook = (m: object) => ({ entry: [{ changes: [{ value: { messages: [{ from: "393331234567", id: "wamid.X", ...m }] } }] }] });
  it("keeps the photo's media id and caption; voice notes stay unreadable", () => {
    expect(parseWebhook(hook({ type: "image", image: { id: "m1", mime_type: "image/jpeg", caption: " ვერ გადავიხადე " } }))[0]!.image).toEqual({ mediaId: "m1", mime: "image/jpeg", caption: "ვერ გადავიხადე" });
    expect(parseWebhook(hook({ type: "audio", audio: { id: "a1" } }))[0]).toMatchObject({ readable: false });
    expect(parseWebhook(hook({ type: "audio", audio: { id: "a1" } }))[0]!.image).toBeUndefined();
  });
  it("refuses files that are not photos or are too large", async () => {
    const meta = (body: object) => vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body)));
    await expect(fetchWhatsAppMedia("m1", meta({ url: "https://x", mime_type: "application/pdf" }))).rejects.toThrow("Unsupported");
    await expect(fetchWhatsAppMedia("m1", meta({ url: "https://x", mime_type: "image/jpeg", file_size: config.maxImageBytes + 1 }))).rejects.toThrow("too large");
  });
});

describe("payment-error screenshots", () => {
  it("explains the visible error in Georgian and offers the pay link and the operator", async () => {
    unpaidOrder();
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "payment_error", error_category: "insufficient_funds", visible_text: "Fondi insufficienti" }));
    const msg = to(NANA).at(-1)!;
    expect(msg.text).toContain(ka.imageError["insufficient_funds"]![0]);
    expect(msg.text).toContain("Fondi insufficienti");
    expect(msg.buttons?.map((b) => b.id)).toEqual(["ლინკი", "ოპერატორი"]);
    expect(store.orders.get("ord_1")!.status).toBe("awaiting_payment");
    await handleIncoming(NANA, "ლინკი"); // tapping "გადახდის ბმული"
    expect(to(NANA).at(-1)!.link?.url).toContain("/pay/");
  });
  it("does not offer a pay link when nothing is waiting for payment", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "payment_error", error_category: "card_declined" }));
    expect(to(NANA).at(-1)!.buttons?.map((b) => b.id)).toEqual(["ოპერატორი"]);
  });
});

describe("unreadable photos get a question, never a guess", () => {
  it("asks for a clearer photo when the model is not confident", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "payment_error", error_category: "card_declined", confident: false }));
    expect(to(NANA).at(-1)!.text).toBe(ka.imageUnclear);
  });
  it("asks the customer to type it when no vision model is available", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing(null));
    expect(to(NANA).at(-1)!.text).toBe(ka.imageUnavailable(true));
  });
  it("falls back from Groq to Claude, and to nothing when both fail", async () => {
    const bad = async () => { throw new Error("429"); };
    const good = async () => blank;
    expect((await readImage(Buffer.from("x"), "image/png", { groq: bad, claude: good }))?.engine).toBe("claude");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await readImage(Buffer.from("x"), "image/png", { groq: bad, claude: bad })).toBeNull();
    vi.restoreAllMocks();
  });
});

describe("transfer receipts", () => {
  it("shows amount, date and number but never marks the order paid from the photo", async () => {
    unpaidOrder();
    const total = store.orders.get("ord_1")!.quote.totalCents / 100;
    const verify = vi.fn(async () => {});
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "transfer_receipt", amount: total, currency: "EUR", date: "28.11.2026", reference: "TX-99817" }, verify));
    const msg = to(NANA).at(-1)!.text;
    expect(msg).toContain("28.11.2026");
    expect(msg).toContain("TX-99817");
    expect(msg).toContain("ფოტოს მიხედვით გადახდას ვერ ვადასტურებთ");
    expect(verify).toHaveBeenCalledTimes(1); // the payment provider is asked; the photo decides nothing
    expect(store.orders.get("ord_1")!.status).toBe("awaiting_payment");
    expect(store.ledger.entries.length).toBe(0);
  });
  it("asks again when nothing on the receipt could be read", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "transfer_receipt" }));
    expect(to(NANA).at(-1)!.text).toBe(ka.imageUnclear);
  });
});

describe("bank details", () => {
  it("uses a recipient name only after the customer confirms it", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "bank_details", recipient_name: "ნინო ბერიძე", iban: IBAN }));
    const ask = to(NANA).at(-1)!;
    expect(ask.text).toContain("ნინო ბერიძე");
    expect(ask.buttons?.map((b) => b.id)).toEqual(["btn_name_yes", "btn_name_no"]);
    expect(store.user(NANA).draft.newRecipientName).toBeUndefined();
    await handleIncoming(NANA, "btn_name_yes");
    expect(store.user(NANA).draft.newRecipientName).toBe("ნინო ბერიძე");
  });
  it("drops the name when the customer says no", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "bank_details", recipient_name: "ნინო ბერიძე" }));
    await handleIncoming(NANA, "btn_name_no");
    expect(store.user(NANA).draft.newRecipientName).toBeUndefined();
    expect(to(NANA).at(-1)!.text).toBe(ka.imageNameDeclined);
  });
  it("never shows or keeps a full IBAN, and never passes off a misread one as correct", async () => {
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "bank_details", iban: IBAN }));
    expect(to(NANA).at(-1)!.text).toContain("GE29 •••• 4917");
    expect(JSON.stringify([bus.lines, store.user(NANA)])).not.toContain(IBAN);
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "bank_details", iban: IBAN.replace("4917", "4918") }));
    expect(to(NANA).at(-1)!.text).toBe(ka.imageIbanUnclear);
    expect(validIban(IBAN)).toBe(IBAN);
  });
});

describe("card photos and card numbers", () => {
  it("refuses a card photo and never passes it to the operator", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    await handleIncomingImage(NANA, photo, undefined, seeing({ kind: "payment_card" }));
    expect(to(NANA).at(-1)!.text).toBe(ka.imageCard);
    expect(to(OP).some((l) => l.image)).toBe(false);
    expect(store.user(NANA).lastImage).toBeUndefined();
  });
  it("masks card numbers and security codes in anything read from a photo", () => {
    expect(scrubCardData("card 4242 4242 4242 4242 cvv 123")).toBe("card •••• •••• cvv •••");
    expect(scrubCardData("ref 1234567890123")).toBe("ref 1234567890123"); // not a card number
  });
});

describe("operator support", () => {
  it("passes a photo and its summary to the operator while a person handles the chat; the bot stays quiet", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    const before = to(NANA).length;
    await handleIncomingImage(NANA, { mediaId: "media-7", caption: "აი ეს მიწერია" }, undefined, seeing({ kind: "payment_error", error_category: "expired_card" }));
    expect(inHandoff(store.user(NANA))).toBe(true);
    expect(to(NANA).length).toBe(before);
    const fwd = to(OP).at(-1)!;
    expect(fwd.image).toEqual({ mediaId: "media-7" });
    expect(fwd.text).toContain(ka.imageError["expired_card"]![0]);
    expect(fwd.text).toContain("აი ეს მიწერია");
    expect(buildPayload(fwd)).toMatchObject({ type: "image", image: { id: "media-7" } });
  });
  it("hands over the photo sent just before the customer asked for a person", async () => {
    await handleIncomingImage(NANA, { mediaId: "media-8" }, undefined, seeing({ kind: "payment_error", error_category: "technical" }));
    expect(to(OP)).toHaveLength(0);
    await handleIncoming(NANA, "ოპერატორი");
    expect(to(OP).at(-1)!.image).toEqual({ mediaId: "media-8" });
    expect(store.user(NANA).lastImage).toBeUndefined();
  });
});
