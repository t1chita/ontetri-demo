import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "../config.js";
import type { Store, Step } from "../domain/store.js";

/**
 * Conversation quality: how often the bot did not understand, how many chats went to a person, and where
 * transfers were dropped. Only counters per day and short scrubbed samples of misunderstood messages are kept:
 * no phone numbers (people are counted by a one-way hash) and no card data.
 */
interface Day {
  counts: Record<string, number>;
  people: string[];
  /** People who asked for an operator that day (same one-way hash). */
  asked?: string[];
}
interface Snapshot {
  days: Record<string, Day>;
  missed: { at: string; text: string; step: string }[];
}

const KEEP_DAYS = 90;
const KEEP_MISSED = 300;
const DRAFT_STALE_MS = 30 * 60_000;

/** Calendar day in Tbilisi time, "2026-11-29". */
export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tbilisi", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Masks card numbers, security codes and long digit runs (phones, accounts) before a sample is stored. */
export function scrubSample(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b(cvv2?|cvc2?|cid)\b\W{0,3}\d{3,4}\b/gi, "$1 •••")
    .replace(/\+?\d(?:[ -]?\d){6,}/g, "•••")
    .slice(0, 160);
}

export class Quality {
  private snap: Snapshot = { days: {}, missed: [] };
  constructor(private file?: string) {}

  static open(): Quality {
    const file = path.join(config.dataDir, "quality.json");
    const q = new Quality(file);
    try {
      if (fs.existsSync(file)) {
        const snap = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Snapshot>;
        q.snap = { days: snap.days ?? {}, missed: snap.missed ?? [] };
      }
    } catch (err) {
      console.warn("[quality] could not read saved numbers, starting empty:", (err as Error).message);
    }
    return q;
  }

  private day(now: Date): Day {
    const key = dayKey(now);
    return (this.snap.days[key] ??= { counts: {}, people: [] });
  }

  private save() {
    if (!this.file) return;
    const keys = Object.keys(this.snap.days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete this.snap.days[k];
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.snap));
    } catch (err) {
      console.warn("[quality] could not save:", (err as Error).message);
    }
  }

  /** Adds one to a counter for today. Never throws: measuring must not break a chat. */
  track(key: string, now = new Date()) {
    const d = this.day(now);
    d.counts[key] = (d.counts[key] ?? 0) + 1;
    this.save();
  }

  /** Counts a person once per day, by a hash of their number; "asked" marks those who asked for an operator. */
  person(phone: string, list: "people" | "asked" = "people", now = new Date()) {
    const d = this.day(now);
    const ids = (d[list] ??= []);
    const id = crypto.createHash("sha256").update(phone).digest("hex").slice(0, 12);
    if (ids.includes(id)) return;
    ids.push(id);
    this.save();
  }

  /** A message the bot answered with "I did not understand", kept as a scrubbed sample for review. */
  missed(text: string, step: string, now = new Date()) {
    this.track("not_understood", now);
    const sample = scrubSample(text);
    if (!sample) return;
    this.snap.missed.push({ at: now.toISOString(), text: sample, step });
    if (this.snap.missed.length > KEEP_MISSED) this.snap.missed.splice(0, this.snap.missed.length - KEEP_MISSED);
    this.save();
  }

  reset() {
    this.snap = { days: {}, missed: [] };
    this.save();
  }

  report(days: number, store: Store, now = new Date()) {
    const span = Math.min(Math.max(Math.floor(days) || 7, 1), KEEP_DAYS);
    const keys = Array.from({ length: span }, (_, i) => dayKey(new Date(now.getTime() - (span - 1 - i) * 86_400_000)));
    const since = now.getTime() - span * 86_400_000;
    const total: Record<string, number> = {};
    const people = new Set<string>();
    const asked = new Set<string>();
    const daily = keys.map((key) => {
      const d = this.snap.days[key] ?? { counts: {}, people: [] };
      for (const [k, v] of Object.entries(d.counts)) total[k] = (total[k] ?? 0) + v;
      d.people.forEach((p) => people.add(p));
      (d.asked ?? []).forEach((p) => asked.add(p));
      return { day: key, messages: d.counts["message"] ?? 0, notUnderstood: d.counts["not_understood"] ?? 0, handoffs: d.counts["handoff_requested"] ?? 0, people: d.people.length };
    });
    const n = (k: string) => total[k] ?? 0;
    const group = (prefix: string) =>
      Object.fromEntries(Object.entries(total).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]));
    const rate = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

    // Dropped drafts: counted when the bot cleared them (expiry or "cancel"), plus drafts that are stale right now.
    const abandoned: Record<string, number> = { ...group("abandoned:") };
    for (const [step, v] of Object.entries(group("cancelled:"))) abandoned[step] = (abandoned[step] ?? 0) + v;
    for (const u of store.users.values()) {
      const seen = Date.parse(u.lastSeenAt ?? "");
      if (u.step !== "idle" && Number.isFinite(seen) && now.getTime() - seen > DRAFT_STALE_MS && seen >= since) {
        abandoned[u.step] = (abandoned[u.step] ?? 0) + 1;
      }
    }
    const orders = [...store.orders.values()].filter((o) => Date.parse(o.createdAt) >= since);
    const unpaid = orders.filter((o) => o.status === "awaiting_payment" && Date.parse(o.payLinkExpiresAt ?? "") < now.getTime()).length;
    const paid = orders.filter((o) => o.status !== "awaiting_payment" && o.status !== "cancelled").length;

    const top = new Map<string, { text: string; count: number; step: string }>();
    for (const m of this.snap.missed) {
      if (Date.parse(m.at) < since) continue;
      const key = m.text.toLowerCase();
      const row = top.get(key) ?? { text: m.text, count: 0, step: m.step };
      row.count += 1;
      top.set(key, row);
    }

    return {
      days: span,
      from: keys[0],
      to: keys[keys.length - 1],
      messages: n("message"),
      people: people.size,
      notUnderstood: n("not_understood"),
      notUnderstoodRate: rate(n("not_understood"), n("message")),
      handoffs: n("handoff_requested"),
      handoffPeople: asked.size,
      handoffRate: rate(asked.size, people.size),
      handoffNoOperator: n("handoff_unavailable"),
      operatorStarted: n("handoff_operator"),
      engines: group("engine:"),
      funnel: { started: n("transfer_started"), priced: n("quote_shown"), confirmed: orders.length, paid },
      abandoned: abandoned as Partial<Record<Step, number>>,
      unpaidOrders: unpaid,
      photos: group("photo:"),
      voice: group("voice:"),
      paymentFailures: group("payment_failed:"),
      topMissed: [...top.values()].sort((a, b) => b.count - a.count).slice(0, 20),
      daily,
    };
  }
}

export const quality = Quality.open();
