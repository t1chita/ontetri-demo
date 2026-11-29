import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/rates/nbg.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/rates/nbg.js")>()),
  getEurGel: vi.fn(async () => ({ eurGel: 3.1, source: "NBG rate (test)", live: false })),
}));
import { store } from "../src/state.js";
import { bus } from "../src/channels/bus.js";
import { handleIncoming } from "../src/conversation.js";
import { dat, erg, forName, gen } from "../src/names.js";
import { isGreetingWord, parseWithRules } from "../src/agent/rules.js";

const NANA = "+393331234567";
const lastTo = (phone: string) => bus.lines.filter((l) => l.to === phone && l.direction === "out").at(-1)!;

describe("Georgian name forms", () => {
  it("declines vowel-, ი- and consonant-ending names", () => {
    expect([gen("გოჩა"), dat("გოჩა"), forName("გოჩა"), erg("გოჩა")]).toEqual(["გოჩას", "გოჩას", "გოჩასთვის", "გოჩამ"]);
    expect([gen("ნინო"), forName("ნინო"), erg("ნინო")]).toEqual(["ნინოს", "ნინოსთვის", "ნინომ"]);
    expect([gen("გიორგი"), dat("გიორგი"), forName("გიორგი"), erg("გიორგი")]).toEqual(["გიორგის", "გიორგის", "გიორგისთვის", "გიორგიმ"]);
    expect([gen("დავით"), dat("დავით"), forName("დავით"), erg("დავით")]).toEqual(["დავითის", "დავითს", "დავითისთვის", "დავითმა"]);
  });

  it("declines only the last word and hyphenates Latin names", () => {
    expect(gen("ნინო ბერიძე")).toBe("ნინო ბერიძის");
    expect(forName("Ana")).toBe("Ana-სთვის");
    expect(erg("Ana")).toBe("Ana-მ");
  });
});

describe("greetings are never recipients", () => {
  it("recognises greetings in Georgian, Russian and Latin letters", () => {
    for (const w of ["ზდრასტი", "ზდრასტი,", "სალამი", "გამარჯობა", "привет", "Здравствуйте", "hello", "privet"]) {
      expect(isGreetingWord(w), w).toBe(true);
    }
    expect(isGreetingWord("გოჩა")).toBe(false);
  });

  it("picks the name after the send verb, not the greeting", () => {
    const i = parseWithRules("ზდრასტი, 1600 ევრო მინდა გავუგზავნო გოჩას", { step: "idle", knownRecipients: [], recentChat: [] });
    expect(i.recipient_name).toBe("გოჩა");
    expect(i.amount_eur).toBe(1600);
  });
});

describe("transfer limits (enforced in code)", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("refuses amounts above the maximum and keeps the recipient", async () => {
    await handleIncoming(NANA, "170383 ევრო გოჩასთვის");
    expect(lastTo(NANA).text).toContain("მაქსიმუმ €1000.00");
    await handleIncoming(NANA, "500");
    const text = lastTo(NANA).text;
    expect(text).toContain("კარგი, €500.00 გოჩასთვის");
    expect(text).toContain("მომწერეთ გოჩას ტელეფონის ნომერი");
  });

  it("refuses amounts below the minimum", async () => {
    await handleIncoming(NANA, "5 ევრო გოჩასთვის");
    expect(lastTo(NANA).text).toContain("მინიმალური თანხაა €10.00");
  });

  it("accepts the maximum itself", async () => {
    await handleIncoming(NANA, "1000 ევრო ანას");
    expect(lastTo(NANA).text).toContain("კარგი, €1000.00 ანასთვის");
  });
});

describe("fresh starts and stale drafts", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("a bare greeting clears an unconfirmed draft", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    expect(store.user(NANA).draft.amountCents).toBe(30000);
    await handleIncoming(NANA, "გამარჯობა");
    expect(lastTo(NANA).text).toContain("OnTetri");
    expect(store.user(NANA).draft).toEqual({});
    expect(store.user(NANA).step).toBe("idle");
  });

  it("restart words clear the draft", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    await handleIncoming(NANA, "თავიდან");
    expect(store.user(NANA).draft).toEqual({});
  });

  it("a stored over-limit amount is rejected before any quote", async () => {
    const u = store.user(NANA);
    u.draft = { amountCents: 17038300, newRecipientName: "მამუკა" };
    u.step = "need_recipient_phone";
    u.lastSeenAt = new Date().toISOString();
    await handleIncoming(NANA, "599 12 34 56");
    expect(lastTo(NANA).text).toContain("მაქსიმუმ");
    expect(store.user(NANA).draft.amountCents).toBeUndefined();
    expect(store.user(NANA).draft.quote).toBeUndefined();
    expect(store.user(NANA).step).toBe("need_amount");
  });

  it("drafts expire after 30 minutes of silence", async () => {
    await handleIncoming(NANA, "300 ევრო ანას");
    const u = store.user(NANA);
    u.lastSeenAt = new Date(Date.now() - 31 * 60_000).toISOString();
    await handleIncoming(NANA, "599 12 34 56");
    // The old draft (300 to ანა) is gone, so the phone alone doesn't continue it.
    expect(store.user(NANA).draft.amountCents).toBeUndefined();
    expect(store.recipientsOf(NANA)).toHaveLength(0);
  });
});

describe("lari amounts in the chat", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("reads lari amounts in the rule parser", () => {
    const ctx = { step: "idle", knownRecipients: [], recentChat: [] };
    expect(parseWithRules("მინდა გოჩას ჩავურიცხო 1600 ლარი", ctx)).toMatchObject({ intent: "send_money", amount_gel: 1600, amount_eur: null, payout_currency: "GEL", recipient_name: "გოჩა" });
    expect(parseWithRules("500₾ ნინოს", ctx).amount_gel).toBe(500);
    expect(parseWithRules("300 lari anas", ctx).amount_gel).toBe(300);
    expect(parseWithRules("300 ევრო ანას", ctx).amount_gel).toBeNull();
  });

  it("quotes an exact lari amount with euros worked out at the NBG rate", async () => {
    await handleIncoming(NANA, "1550 ლარი ანას"); // 1550 / 3.10 = €500
    expect(lastTo(NANA).text).toContain("კარგი, 1550.00 ₾ ანასთვის");
    await handleIncoming(NANA, "599 12 34 56");
    const q = lastTo(NANA).text;
    expect(q).toContain("ანა მიიღებს: 1550.00 ₾");
    expect(q).toContain("თქვენ იხდით: €500.00 + საკომისიო €7.50 (1.5%)");
    expect(q).toContain("სულ გადასახდელი: €507.50");
  });

  it("applies the euro limits to lari amounts and shows both currencies", async () => {
    await handleIncoming(NANA, "5000 ლარი ანას"); // ≈ €1612.91
    expect(lastTo(NANA).text).toContain("5000.00 ₾ ≈ €1612.91 — ერთ გადარიცხვაზე ლიმიტი €1000.00-მდეა");
    expect(store.user(NANA).draft.targetGelCents).toBeUndefined();
  });
});

describe("full names and example hints", () => {
  beforeEach(() => {
    store.reset();
    bus.clear();
  });

  it("declines surnames on the last word only", () => {
    expect(gen("გოჩა ბაინდურაძე")).toBe("გოჩა ბაინდურაძის");
    expect(dat("გოჩა ბაინდურაძე")).toBe("გოჩა ბაინდურაძეს");
    expect(forName("გოჩა ბაინდურაძე")).toBe("გოჩა ბაინდურაძისთვის");
    expect(erg("გოჩა ბაინდურაძე")).toBe("გოჩა ბაინდურაძემ");
    expect([gen("ნიკა ჩიტაშვილი"), dat("ნიკა ჩიტაშვილი"), erg("ნიკა ჩიტაშვილი")]).toEqual(["ნიკა ჩიტაშვილის", "ნიკა ჩიტაშვილს", "ნიკა ჩიტაშვილმა"]);
  });

  it("captures a full name with a case ending, and a bare full-name reply", () => {
    const ctx = { step: "idle", knownRecipients: [], recentChat: [] };
    expect(parseWithRules("300 ევრო გოჩა ბაინდურაძეს", ctx)).toMatchObject({ amount_eur: 300, recipient_name: "გოჩა ბაინდურაძე" });
    expect(parseWithRules("გოჩა ბაინდურაძე", { ...ctx, step: "need_recipient" }).recipient_name).toBe("გოჩა ბაინდურაძე");
    expect(parseWithRules("გამარჯობა", { ...ctx, step: "need_recipient" }).recipient_name).toBeNull();
    expect(parseWithRules("900 ლარი ნიკა ჩიტაშვილს", ctx).recipient_name).toBe("ნიკა ჩიტაშვილი");
    expect(parseWithRules("200 ევრო დავითს", ctx).recipient_name).toBe("დავითი");
    expect(parseWithRules("200 ევრო ბაინდურაძისთვის", ctx).recipient_name).toBe("ბაინდურაძე");
  });

  it("puts an italic example on its own last line under each question", async () => {
    await handleIncoming(NANA, "გამარჯობა");
    expect(lastTo(NANA).text.split("\n").at(-1)).toBe("_მაგ.: 300 ევრო გოჩა ბაინდურაძეს_");
    await handleIncoming(NANA, "გოჩა ბაინდურაძეს 300 ევრო");
    const t = lastTo(NANA).text;
    expect(t).toContain("კარგი, €300.00 გოჩა ბაინდურაძისთვის.");
    expect(t).toContain("მომწერეთ გოჩას ტელეფონის ნომერი. ბარათს ან IBAN-ს გოჩა თავად დაამატებს");
    expect(t.split("\n").at(-1)).toBe("_მაგ.: 599 12 34 56_");
  });
});
