import { config } from "../config.js";
import { OutMessage } from "./types.js";

const GRAPH = "https://graph.facebook.com/v25.0";

/** Plain text, with the link (if any) written out at the end. Used as the fallback for every message. */
export function textPayload(msg: OutMessage) {
  const to = msg.to.replace(/^\+/, "");
  const body = msg.link ? `${msg.text}\n\n${msg.link.label}: ${msg.link.url}` : msg.text;
  return { messaging_product: "whatsapp", to, type: "text", text: { body: body.slice(0, 4096), preview_url: true } };
}

/**
 * The richest WhatsApp form for a message:
 * - a list menu (up to 10 choices with descriptions) when it has a list;
 * - reply buttons (max 3, titles max 20 chars) when it has buttons;
 * - a "cta_url" button that opens the link when it has a link (payment page, recipient card page);
 * - plain text otherwise.
 * A message can't have both reply buttons and a URL button, so buttons win and the link goes in the text.
 */
export function buildPayload(msg: OutMessage) {
  const to = msg.to.replace(/^\+/, "");
  if (msg.list?.rows.length) {
    const body = msg.link ? `${msg.text}\n\n${msg.link.label}: ${msg.link.url}` : msg.text;
    return {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: body.slice(0, 1024) },
        action: {
          button: msg.list.button.slice(0, 20),
          sections: [
            {
              rows: msg.list.rows.slice(0, 10).map((r) => ({
                id: r.id.slice(0, 200),
                title: r.title.slice(0, 24),
                ...(r.description ? { description: r.description.slice(0, 72) } : {}),
              })),
            },
          ],
        },
      },
    };
  }
  if (msg.buttons?.length) {
    const body = msg.link ? `${msg.text}\n\n${msg.link.label}: ${msg.link.url}` : msg.text;
    return {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: body.slice(0, 1024) },
        action: {
          buttons: msg.buttons.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: b.title.slice(0, 20) } })),
        },
      },
    };
  }
  if (msg.link) {
    return {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "cta_url",
        body: { text: msg.text.slice(0, 1024) },
        action: { name: "cta_url", parameters: { display_text: msg.link.label.slice(0, 20), url: msg.link.url } },
      },
    };
  }
  return textPayload(msg);
}

async function post(payload: unknown, fetchImpl: typeof fetch) {
  const res = await fetchImpl(`${GRAPH}/${config.whatsapp.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.whatsapp.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${await res.text()}`);
}

/** Sends a message through the WhatsApp Cloud API. If an interactive message is rejected, resends it as plain text. */
export async function sendWhatsApp(msg: OutMessage, fetchImpl: typeof fetch = fetch) {
  const payload = buildPayload(msg);
  if (payload.type === "text") return post(payload, fetchImpl);
  try {
    await post(payload, fetchImpl);
  } catch (err) {
    console.warn("WhatsApp interactive send failed, retrying as plain text:", (err as Error).message);
    await post(textPayload(msg), fetchImpl);
  }
}

/**
 * Sends an approved template. Business-initiated messages outside WhatsApp's 24-hour window must be templates.
 * Test numbers come with "hello_world" (en_US). Production needs our own Georgian template
 * ("ontetri_recipient_invite") submitted for approval in WhatsApp Manager.
 */
export async function sendTemplate(to: string, name = "hello_world", language = "en_US", fetchImpl: typeof fetch = fetch) {
  await post(
    { messaging_product: "whatsapp", to: to.replace(/^\+/, ""), type: "template", template: { name, language: { code: language } } },
    fetchImpl,
  );
}

// Phones we already sent a re-engagement template to recently, so a failing template can't loop.
const templated = new Map<string, number>();

/** On a 24-hour-window failure (131047), send the template once per phone per hour so the person can reply. */
export async function reengage(phone: string) {
  const last = templated.get(phone) ?? 0;
  if (Date.now() - last < 60 * 60_000) return false;
  templated.set(phone, Date.now());
  await sendTemplate(phone);
  console.warn(
    `[delivery] sent template "hello_world" to ${phone} to open the conversation. ` +
      `For production, submit a Georgian template "ontetri_recipient_invite" for approval and send that instead.`,
  );
  return true;
}

/** Pulls (from, text, id) out of a WhatsApp webhook body. Button taps return the button id; `id` is Meta's message id. */
export interface IncomingWhatsApp {
  from: string;
  text: string;
  id?: string;
  /** False for photos, voice notes, stickers, locations…: the bot can only read text and button taps. */
  readable: boolean;
}

export function parseWebhook(body: any): IncomingWhatsApp[] {
  const out: IncomingWhatsApp[] = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const m of change.value?.messages ?? []) {
        const from = `+${m.from}`;
        const id: string | undefined = typeof m.id === "string" ? m.id : undefined;
        if (m.type === "text") out.push({ from, text: m.text.body, id, readable: true });
        else if (m.type === "interactive" && m.interactive?.button_reply)
          out.push({ from, text: m.interactive.button_reply.id, id, readable: true });
        else if (m.type === "interactive" && m.interactive?.list_reply)
          out.push({ from, text: m.interactive.list_reply.id, id, readable: true });
        else if (m.type === "button") out.push({ from, text: m.button.payload ?? m.button.text, id, readable: true });
        else out.push({ from, text: `[${m.type}]`, id, readable: false });
      }
    }
  }
  return out;
}

/**
 * Marks the person's message as read (blue ticks) and shows "typing…" until the bot replies (max ~25 s).
 * Best effort: a failure here never blocks the reply.
 */
export async function markReadAndTyping(messageId: string, fetchImpl: typeof fetch = fetch) {
  try {
    await post(
      { messaging_product: "whatsapp", status: "read", message_id: messageId, typing_indicator: { type: "text" } },
      fetchImpl,
    );
  } catch (err) {
    console.warn("typing indicator failed:", (err as Error).message);
  }
}
