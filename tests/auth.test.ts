import { afterEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { app } from "../src/server.js";
import { config } from "../src/config.js";

async function get(path: string, password?: string) {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    const headers: Record<string, string> = {};
    if (password !== undefined) headers.authorization = "Basic " + Buffer.from(`ops:${password}`).toString("base64");
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers, redirect: "manual" });
    return res.status;
  } finally {
    server.close();
  }
}

describe("operator password", () => {
  afterEach(() => {
    (config as { adminPassword: string }).adminPassword = "";
  });

  it("leaves everything open when ADMIN_PASSWORD is empty (local demo)", async () => {
    expect(await get("/api/admin/state")).toBe(200);
  });

  it("locks the simulator and admin APIs when a password is set", async () => {
    (config as { adminPassword: string }).adminPassword = "s3cret";
    expect(await get("/api/admin/state")).toBe(401);
    expect(await get("/api/sim/history")).toBe(401);
    expect(await get("/admin")).toBe(401);
    expect(await get("/api/admin/state", "wrong")).toBe(401);
    expect(await get("/api/admin/state", "s3cret")).toBe(200);
  });

  it("keeps health, privacy and the WhatsApp webhook public", async () => {
    (config as { adminPassword: string }).adminPassword = "s3cret";
    expect(await get("/healthz")).toBe(200);
    expect(await get("/privacy")).toBe(200);
    expect(await get("/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1")).not.toBe(401);
  });
});
