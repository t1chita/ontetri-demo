import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/rates/nbg.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/rates/nbg.js")>()),
  getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "NBG rate (test)", live: false })),
}));
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { ka } from "../src/copy.js";

const NANA = "+393331234567";
const ANA = "+995599123456";
const lastTo = (phone: string) => bus.lines.filter((l) => l.to === phone && l.direction === "out").at(-1)!;

beforeEach(async () => {
  store.reset();
  bus.clear();
  // Nana adds Ana as a recipient, so Ana's number is known as a recipient.
  await handleIncoming(NANA, "300 ევრო ანას");
  await handleIncoming(NANA, "599 12 34 56");
  expect(store.recipientByPhone(ANA)).toHaveLength(1);
});

describe("a former recipient can start their own transfer", () => {
  it("'ახალი' gives the welcome, not the recipient message", async () => {
    await handleIncoming(ANA, "ახალი");
    expect(lastTo(ANA).text).toBe(ka.welcome);
  });

  it("a transfer request goes to the sender flow", async () => {
    await handleIncoming(ANA, "100 ევრო გიორგის");
    expect(lastTo(ANA).text).not.toBe(ka.recipientHelp);
    expect(store.user(ANA).step).not.toBe("idle");
  });

  it("a plain greeting still resends the add-card link while the card is missing", async () => {
    await handleIncoming(ANA, "გამარჯობა");
    expect(lastTo(ANA).link?.url).toContain("/r/");
  });
});
