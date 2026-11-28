import { describe, expect, it, vi } from "vitest";
import { markReadAndTyping, parseWebhook } from "../src/channels/whatsapp.js";

const hook = (m: object) => ({ entry: [{ changes: [{ value: { messages: [{ from: "393331234567", id: "wamid.X", ...m }] } }] }] });

describe("incoming media", () => {
  it("marks text as readable and photos/voice as not", () => {
    expect(parseWebhook(hook({ type: "text", text: { body: "300 ევრო ანას" } }))[0]).toMatchObject({ readable: true, id: "wamid.X" });
    expect(parseWebhook(hook({ type: "image", image: {} }))[0].readable).toBe(false);
    expect(parseWebhook(hook({ type: "audio", audio: {} }))[0].readable).toBe(false);
  });
});

describe("typing indicator", () => {
  it("sends read + typing for the message id and never throws", async () => {
    const ok = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await markReadAndTyping("wamid.X", ok as unknown as typeof fetch);
    expect(JSON.parse(ok.mock.calls[0][1].body)).toEqual({
      messaging_product: "whatsapp", status: "read", message_id: "wamid.X", typing_indicator: { type: "text" },
    });
    const bad = vi.fn().mockResolvedValue(new Response("nope", { status: 400 }));
    await expect(markReadAndTyping("wamid.X", bad as unknown as typeof fetch)).resolves.toBeUndefined();
  });
});
