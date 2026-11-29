import { store } from "../state.js";
import { bus } from "../channels/bus.js";
import { config } from "../config.js";
import { statusKa } from "../copy.js";
import { ChatLine } from "../channels/types.js";
import { inHandoff } from "./handoff.js";

/**
 * The operator's web inbox: every customer chat with its history and photos, and who is waiting for a person.
 * It reads the same chat lines the bot produced; replies go through the same operator steps as WhatsApp commands.
 */
const customerLines = (phone: string) => bus.lines.filter((l) => l.to === phone && !l.operatorNotice);

const WINDOW_MS = 24 * 60 * 60_000;

/** Free-form WhatsApp replies only reach a customer who wrote in the last 24 hours. Simulator chats have no window. */
export function canReply(phone: string, now = Date.now()): boolean {
  if (!config.whatsapp.enabled || phone.startsWith("sim:") || bus.isSimulator(phone)) return true;
  const last = Date.parse(store.users.get(phone)?.lastWhatsAppAt ?? "");
  return Number.isFinite(last) && now - last < WINDOW_MS;
}

function summary(phone: string, lines: ChatLine[]) {
  const user = store.users.get(phone);
  const last = lines[lines.length - 1];
  const handoff = user ? inHandoff(user) : false;
  return {
    phone,
    name: user?.name ?? null,
    handoff,
    /** A person is handling the chat and the customer wrote last: someone should answer. */
    waiting: handoff && last?.direction === "in",
    canReply: canReply(phone),
    lastText: last?.text.slice(0, 140) ?? "",
    lastAt: last?.at ?? null,
    lastDirection: last?.direction ?? null,
  };
}

/** Chats that need a person first, then the most recent. */
export function listChats() {
  const byPhone = new Map<string, ChatLine[]>();
  for (const l of bus.lines) {
    if (l.operatorNotice) continue;
    const list = byPhone.get(l.to) ?? [];
    list.push(l);
    byPhone.set(l.to, list);
  }
  for (const u of store.users.values()) if (inHandoff(u) && !byPhone.has(u.phone)) byPhone.set(u.phone, []);
  return [...byPhone.entries()]
    .map(([phone, lines]) => summary(phone, lines))
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || Number(b.handoff) - Number(a.handoff) || (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}

export function chatDetail(phone: string) {
  const lines = customerLines(phone);
  const user = store.users.get(phone);
  if (!user && !lines.length) return null;
  const orders = [...store.orders.values()]
    .filter((o) => o.senderPhone === phone)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      status: o.status,
      statusKa: statusKa[o.status],
      totalCents: o.quote.totalCents,
      recipient: store.recipients.get(o.recipientId)?.name ?? null,
    }));
  return {
    ...summary(phone, lines),
    handoffUntil: user?.handoffUntil ?? null,
    lines: lines.map((l) => ({
      id: l.id,
      at: l.at,
      direction: l.direction,
      text: l.text,
      ...(l.link ? { link: l.link } : {}),
      ...(l.buttons?.length ? { buttons: l.buttons.map((b) => b.title) } : {}),
      ...(l.list?.rows.length ? { buttons: l.list.rows.map((r) => r.title) } : {}),
      ...(l.image ? { image: l.image.mediaId } : {}),
    })),
    orders,
  };
}

/** Only photos that appear in a customer's chat can be opened through the inbox. */
export const isChatImage = (mediaId: string) => bus.lines.some((l) => !l.operatorNotice && l.image?.mediaId === mediaId);
