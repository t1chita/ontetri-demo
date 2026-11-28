import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { isFirstDelivery, runInOrder, verifyMetaSignature } from "../src/channels/webhook-guard.js";

const body = Buffer.from('{"entry":[]}');
const sign = (secret: string) => "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");

describe("WhatsApp webhook signature", () => {
  it("accepts a body signed with the app secret", () => {
    expect(verifyMetaSignature(body, sign("s3cret"), "s3cret")).toBe(true);
  });
  it("refuses a wrong or missing signature when a secret is set", () => {
    expect(verifyMetaSignature(body, sign("other"), "s3cret")).toBe(false);
    expect(verifyMetaSignature(body, undefined, "s3cret")).toBe(false);
  });
  it("skips the check when no secret is configured (local demo)", () => {
    expect(verifyMetaSignature(body, undefined, "")).toBe(true);
  });
});

describe("duplicate WhatsApp deliveries", () => {
  it("handles a message id only once", () => {
    expect(isFirstDelivery("wamid.test-1")).toBe(true);
    expect(isFirstDelivery("wamid.test-1")).toBe(false);
  });
});

describe("per-sender ordering", () => {
  it("runs one sender's messages in arrival order", async () => {
    const done: string[] = [];
    const slow = runInOrder("+391", async () => { await new Promise((r) => setTimeout(r, 20)); done.push("first"); });
    const fast = runInOrder("+391", async () => { done.push("second"); });
    await Promise.all([slow, fast]);
    expect(done).toEqual(["first", "second"]);
  });
});

describe("per-phone message limit", () => {
  it("allows the limit, warns once, then stays silent, and resets after a minute", async () => {
    const { checkRate } = await import("../src/channels/webhook-guard.js");
    const t = 1_000_000;
    expect(checkRate("+392", 2, t)).toBe("ok");
    expect(checkRate("+392", 2, t + 1)).toBe("ok");
    expect(checkRate("+392", 2, t + 2)).toBe("limited");
    expect(checkRate("+392", 2, t + 3)).toBe("silent");
    expect(checkRate("+392", 2, t + 61_000)).toBe("ok");
  });
});
