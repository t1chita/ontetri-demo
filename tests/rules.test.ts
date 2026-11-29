import { describe, expect, it } from "vitest";
import { numberWordsToDigits, parseWithRules } from "../src/agent/rules.js";
import { AgentContext } from "../src/agent/intent.js";

const ctx = (over: Partial<AgentContext> = {}): AgentContext => ({ step: "idle", knownRecipients: [], recentChat: [], ...over });

describe("rule parser (offline fallback)", () => {
  it("reads amount and a Georgian name with a case ending", () => {
    const i = parseWithRules("300 ევრო ანას", ctx());
    expect(i.intent).toBe("send_money");
    expect(i.amount_eur).toBe(300);
    expect(i.recipient_name).toBe("ანა");
  });

  it("understands '59 - Georgia' as a country pick, not 59 euros (Ria's bot fails here)", () => {
    const i = parseWithRules("59 - Georgia", ctx());
    expect(i.destination_country).toBe("GE");
    expect(i.amount_eur).toBeNull();
  });

  it("reads a Georgian mobile number without treating it as an amount", () => {
    const i = parseWithRules("599 12 34 56", ctx({ step: "need_recipient_phone" }));
    expect(i.intent).toBe("give_recipient_phone");
    expect(i.recipient_phone).toBe("+995599123456");
    expect(i.amount_eur).toBeNull();
  });

  it("finds a known recipient in Latin-letter Georgian", () => {
    const i = parseWithRules("gavugzavne 200 anas", ctx({ knownRecipients: [{ name: "Ana", phone: "+995599123456" }] }));
    expect(i.amount_eur).toBe(200);
    expect(i.recipient_name).toBe("Ana");
  });

  it("handles repeat, currency, confirm and received", () => {
    expect(parseWithRules("იგივე", ctx()).intent).toBe("repeat_last");
    expect(parseWithRules("ლარში", ctx()).payout_currency).toBe("GEL");
    expect(parseWithRules("კი", ctx({ step: "awaiting_confirm" })).intent).toBe("confirm");
    expect(parseWithRules("მივიღე", ctx()).intent).toBe("received");
    expect(parseWithRules("btn_eur", ctx()).payout_currency).toBe("EUR");
  });

  it("finds the name when a phone number follows it", () => {
    const i = parseWithRules("300 ევრო ანას +995599123456", ctx());
    expect(i).toMatchObject({ intent: "send_money", amount_eur: 300, recipient_name: "ანა", recipient_phone: "+995599123456" });
  });

  it("reads verb + relative + amount", () => {
    expect(parseWithRules("გაუგზავნე დედას 150", ctx())).toMatchObject({ intent: "send_money", amount_eur: 150, recipient_name: "დედა" });
    expect(parseWithRules("gaugzavne ninos 80", ctx())).toMatchObject({ amount_eur: 80, recipient_name: "Nino" });
  });

  it("recognises status questions", () => {
    for (const q of ["როდის მივა ფული?", "სად არის ფული", "სადაა ჩემი გზავნილი?", "rodis miva?"]) {
      expect(parseWithRules(q, ctx()).intent, q).toBe("status");
    }
  });

  it("reads Georgian number words as amounts", () => {
    expect(parseWithRules("სამასი ანასთვის", ctx())).toMatchObject({ intent: "send_money", amount_eur: 300, recipient_name: "ანა" });
    expect(parseWithRules("ორას ორმოცდაათი ევრო", ctx()).amount_eur).toBe(250);
    expect(parseWithRules("sami asi evro anas", ctx()).amount_eur).toBe(300);
    expect(numberWordsToDigits("ასი")).toBe("100");
    expect(numberWordsToDigits("ხუთასი")).toBe("500");
    expect(numberWordsToDigits("ათასი")).toBe("1000");
    expect(numberWordsToDigits("ათას ხუთასი")).toBe("1500");
    expect(numberWordsToDigits("ორმოცდაათი")).toBe("50");
    expect(numberWordsToDigits("სამოცდაათი ევრო")).toBe("70 ევრო");
    expect(numberWordsToDigits("სამოცდაათ ევროს")).toBe("70 ევროს");
    expect(numberWordsToDigits("სამოცდაათი, ანას")).toBe("70, ანას");
    expect(numberWordsToDigits("სამოცდა ათი ევრო")).toBe("70 ევრო");
    expect(numberWordsToDigits("ოთხმოცდათხუთმეტი")).toBe("95");
    expect(numberWordsToDigits("ას ოცდახუთი ევრო")).toBe("125 ევრო");
    expect(numberWordsToDigits("ასე გავიგე")).toBe("ასე გავიგე");
    expect(numberWordsToDigits("ორი კი")).toBe("ორი კი"); // a lone small number word is left alone
  });
});
