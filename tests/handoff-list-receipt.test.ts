import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/rates/nbg.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/rates/nbg.js")>()),
  getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "NBG rate (test)", live: false })),
}));
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { config } from "../src/config.js";
import { handleIncoming } from "../src/conversation.js";
import { buildPayload, parseWebhook } from "../src/channels/whatsapp.js";
import { parseOperatorCommand, wantsHuman } from "../src/support/handoff.js";
import { ka, tbilisiTime } from "../src/copy.js";

const NANA = "+393331234567";
const ANA = "+995599123456";
const OP = "+995577000111";
const out = (phone: string) => bus.lines.filter((l) => l.to === phone && l.direction === "out");
const lastTo = (phone: string) => out(phone).at(-1)!;

beforeEach(() => {
  store.reset();
  bus.clear();
  config.whatsapp.operatorPhone = OP;
});

describe("WhatsApp list menus", () => {
  it("builds a list payload with at most 10 rows and trimmed titles", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, title: `ძალიან გრძელი სახელი და გვარი ${i}` }));
    const p = buildPayload({ to: "+1", text: "ვის?", list: { button: "მიმღების არჩევა", rows } }) as any;
    expect(p.interactive.type).toBe("list");
    expect(p.interactive.action.sections[0].rows).toHaveLength(10);
    expect(p.interactive.action.sections[0].rows[0].title.length).toBeLessThanOrEqual(24);
  });

  it("reads a list pick as its row id", () => {
    const body = { entry: [{ changes: [{ value: { messages: [{ from: "39333", id: "m1", type: "interactive", interactive: { type: "list_reply", list_reply: { id: "btn_gel", title: "ლარი ₾" } } }] } }] }] };
    expect(parseWebhook(body)[0]).toMatchObject({ text: "btn_gel", readable: true });
  });

  it("offers saved recipients as a list, and picking one continues the transfer", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "599 12 34 56");
    await handleIncoming(NANA, "btn_gel");
    await handleIncoming(NANA, "btn_cancel");
    await handleIncoming(NANA, "200 ევრო");
    const menu = lastTo(NANA).list!;
    expect(menu.rows.map((r) => r.title)).toEqual(["ანა"]);
    await handleIncoming(NANA, menu.rows[0].id);
    expect(lastTo(NANA).list?.rows.map((r) => r.id)).toEqual(["btn_gel", "btn_eur"]);
  });
});

describe("hand-off to a person", () => {
  it("recognises the operator words", () => {
    expect(wantsHuman("ოპერატორი")).toBe(true);
    expect(wantsHuman("ადამიანთან მინდა საუბარი")).toBe(true);
    expect(wantsHuman("help")).toBe(true);
    expect(wantsHuman("300 ევრო ანას")).toBe(false);
  });

  it("reads operator replies and end commands", () => {
    expect(parseOperatorCommand("+393331234567 გამარჯობა!")).toEqual({ kind: "reply", to: NANA, text: "გამარჯობა!" });
    expect(parseOperatorCommand("/end 393331234567")).toEqual({ kind: "end", to: NANA });
    expect(parseOperatorCommand("გამარჯობა")).toBeNull();
  });

  it("goes quiet, forwards to the operator, relays answers, and returns to the bot on „ბოტი“", async () => {
    await handleIncoming(NANA, "ოპერატორი");
    expect(lastTo(NANA).text).toBe(ka.operator);
    expect(lastTo(OP).text).toContain(NANA);

    const before = out(NANA).length;
    await handleIncoming(NANA, "300 ევრო ანას");
    expect(out(NANA).length).toBe(before); // bot stays silent
    expect(lastTo(OP).text).toContain("300 ევრო ანას");

    await handleIncoming(OP, `${NANA} გამარჯობა, რით დაგეხმაროთ?`);
    expect(lastTo(NANA).text).toBe("👤 ოპერატორი: გამარჯობა, რით დაგეხმაროთ?");

    await handleIncoming(NANA, "ბოტი");
    expect(lastTo(NANA).text).toBe(ka.backToBot);
    await handleIncoming(NANA, "300 ევრო ანას");
    expect(lastTo(NANA).text).toContain("ტელეფონის ნომერი");
  });

  it("without an operator number, says no one is available and keeps the bot on", async () => {
    config.whatsapp.operatorPhone = "";
    await handleIncoming(NANA, "ოპერატორი");
    expect(lastTo(NANA).text).toBe(ka.operatorUnavailable);
    await handleIncoming(NANA, "300 ევრო ანას");
    expect(lastTo(NANA).text).toContain("ტელეფონის ნომერი");
  });
});

describe("receipt", () => {
  it("shows amount received, rate, fee, total paid and Tbilisi time", () => {
    const text = ka.receipt({
      name: "ანა ბერიძე",
      masked: "•••• 4242",
      q: { amountCents: 30000, feeCents: 300, totalCents: 30300, payoutCurrency: "GEL", rate: 3.1, rateSource: "NBG", payoutCents: 93000, expiresAt: "" },
      cardExtraCents: 150,
      at: new Date("2026-11-29T00:10:00Z"),
      ref: "ABC123",
    });
    expect(text).toContain("930.00 ₾");
    expect(text).toContain("1 € = 3.1000 ₾");
    expect(text).toContain("საკომისიო: €3.00");
    expect(text).toContain("სულ გადახდილი: *€304.50*");
    expect(text).toContain("29.11.2026, 04:10");
  });

  it("formats Tbilisi time (UTC+4)", () => {
    expect(tbilisiTime(new Date("2026-01-01T20:05:00Z"))).toBe("02.01.2026, 00:05");
  });
});
void ANA;
