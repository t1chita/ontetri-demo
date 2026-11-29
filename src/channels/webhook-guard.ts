import crypto from "node:crypto";

/**
 * Checks Meta's X-Hub-Signature-256 header ("sha256=<hex HMAC of the raw body>").
 * Without an app secret the check is skipped (local demo, simulator); with one, a missing or wrong signature fails.
 */
export function verifyMetaSignature(rawBody: Buffer | undefined, header: string | undefined, appSecret: string): boolean {
  if (!appSecret) return true;
  if (!rawBody || !header?.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const given = header.slice("sha256=".length);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given, "utf8"), Buffer.from(expected, "utf8"));
}

const seen = new Map<string, number>();
const SEEN_TTL_MS = 24 * 60 * 60_000;

/** True the first time a WhatsApp message id is seen (within 24 hours), false for Meta's retries of the same message. */
export function isFirstDelivery(messageId: string, now = Date.now()): boolean {
  for (const [id, at] of seen) {
    if (now - at <= SEEN_TTL_MS) break; // Map keeps insertion order, so the oldest entries come first
    seen.delete(id);
  }
  if (seen.has(messageId)) return false;
  seen.set(messageId, now);
  return true;
}

const queues = new Map<string, Promise<unknown>>();

/** Runs tasks for the same key (a phone number) one after another; different keys still run in parallel. */
export function runInOrder<T>(key: string, task: () => Promise<T>): Promise<T> {
  const prev = queues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  queues.set(key, next);
  next.finally(() => {
    if (queues.get(key) === next) queues.delete(key);
  }).catch(() => undefined);
  return next;
}

const windows = new Map<string, number[]>();

/**
 * Sliding one-minute limit per phone, so one number can't flood the bot (and the AI bill).
 * Returns "ok", "limited" for the first blocked message in a burst (warn the person once), or "silent" after that.
 */
export function checkRate(phone: string, perMinute: number, now = Date.now()): "ok" | "limited" | "silent" {
  const recent = (windows.get(phone) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMinute) {
    const warned = recent.length > perMinute;
    recent.push(now); // count blocked messages too, so the warning goes out only once per burst
    windows.set(phone, recent);
    return warned ? "silent" : "limited";
  }
  recent.push(now);
  windows.set(phone, recent);
  return "ok";
}
