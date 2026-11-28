import { describe, expect, it, vi } from "vitest";
import { buildPayload, sendWhatsApp } from "../src/channels/whatsapp.js";

const pay = { to: "+995599000001", text: "გადაიხადეთ დაცულ გვერდზე.", link: { url: "https://x.example/pay/ord_1", label: "გადახდა €568.90" } };

describe("WhatsApp payloads", () => {
  it("sends links as a cta_url button", () => {
    expect(buildPayload(pay)).toEqual({
      messaging_product: "whatsapp",
      to: "995599000001",
      type: "interactive",
      interactive: {
        type: "cta_url",
        body: { text: "გადაიხადეთ დაცულ გვერდზე." },
        action: { name: "cta_url", parameters: { display_text: "გადახდა €568.90", url: "https://x.example/pay/ord_1" } },
      },
    });
  });

  it("keeps button text at 20 characters or fewer", () => {
    const p = buildPayload({ ...pay, link: { ...pay.link, label: "ძალიან გრძელი ღილაკის ტექსტი" } }) as any;
    expect(p.interactive.action.parameters.display_text.length).toBeLessThanOrEqual(20);
  });

  it("uses reply buttons when the message has buttons, with the link in the text", () => {
    const p = buildPayload({ ...pay, buttons: [{ id: "btn_confirm", title: "დადასტურება" }] }) as any;
    expect(p.interactive.type).toBe("button");
    expect(p.interactive.body.text).toContain("https://x.example/pay/ord_1");
  });

  it("falls back to plain text with the URL when the interactive send fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("bad", { status: 400 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    await sendWhatsApp(pay, fetchMock as unknown as typeof fetch);
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(second.type).toBe("text");
    expect(second.text.body).toContain("გადახდა €568.90: https://x.example/pay/ord_1");
  });
});

describe("simulator numbers stay in the simulator", () => {
  it("doesn't send real WhatsApp messages to simulator-only phones", async () => {
    const { bus } = await import("../src/channels/bus.js");
    bus.markSimulator("+393331234567");
    expect(bus.isSimulator("+393331234567")).toBe(true);
    bus.markWhatsApp("+393331234567");
    expect(bus.isSimulator("+393331234567")).toBe(false);
    bus.markSimulator("+393331234567"); // a real WhatsApp user stays on WhatsApp
    expect(bus.isSimulator("+393331234567")).toBe(false);
  });
});
