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
  if (msg.image) {
    return { messaging_product: "whatsapp", to, type: "image", image: { id: msg.image.mediaId, caption: msg.text.slice(0, 1024) } };
  }
  if (msg.audio) return { messaging_product: "whatsapp", to, type: "audio", audio: { id: msg.audio.mediaId } };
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

/** Send only the configured, approved Georgian utility template; never hello_world. */
export async function sendTemplate(to: string, name = config.whatsapp.recipientTemplate, language = config.whatsapp.templateLanguage, fetchImpl: typeof fetch = fetch) {
  if (!config.whatsapp.templateApproved) throw new Error("Georgian WhatsApp template is not marked approved; submit it to Meta first");
  await post({ messaging_product: "whatsapp", to: to.replace(/^\+/, ""), type: "template", template: { name, language: { code: language } } }, fetchImpl);
}

const templated = new Map<string, number>();
/** Legacy delivery-window callback recovery uses the same Georgian template. A template does NOT open the window: the customer's reply does. */
export async function reengage(phone: string) {
  const last = templated.get(phone) ?? 0;
  if (Date.now() - last < 60 * 60_000) return false;
  await sendTemplate(phone);
  templated.set(phone, Date.now());
  console.warn(`[delivery] sent Georgian utility template to ${phone}; waiting for their reply`);
  return true;
}

/** Pulls (from, text, id) out of a WhatsApp webhook body. Button taps return the button id; `id` is Meta's message id. */
export interface IncomingWhatsApp {
  from: string;
  text: string;
  id?: string;
  /** False for photos, voice notes, stickers, locations…: only text and button taps go straight to the text parser. */
  readable: boolean;
  /** A photo: read by the vision model instead of the text parser. */
  image?: { mediaId: string; mime?: string; caption?: string };
  /** A voice note or audio file: transcribed first, then handled like a typed message. */
  audio?: { mediaId: string; mime?: string };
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
        else if (m.type === "image" && typeof m.image?.id === "string")
          out.push({
            from,
            text: "[image]",
            id,
            readable: false,
            image: {
              mediaId: m.image.id,
              ...(typeof m.image.mime_type === "string" ? { mime: m.image.mime_type } : {}),
              ...(typeof m.image.caption === "string" && m.image.caption.trim() ? { caption: m.image.caption.trim() } : {}),
            },
          });
        else if (m.type === "audio" && typeof m.audio?.id === "string")
          out.push({ from, text: "[audio]", id, readable: false, audio: { mediaId: m.audio.id, ...(typeof m.audio.mime_type === "string" ? { mime: m.audio.mime_type } : {}) } });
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

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** WhatsApp voice notes are audio/ogg (Opus); the others are formats the transcriber also accepts. */
const AUDIO_TYPES = ["audio/ogg", "audio/opus", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/webm"];

/**
 * Downloads a customer photo or voice note from WhatsApp (two steps: media id -> short-lived URL -> bytes).
 * The bytes are only held in memory for reading; they are never written to disk.
 */
export async function fetchWhatsAppMedia(mediaId: string, fetchImpl: typeof fetch = fetch, kind: "image" | "audio" = "image"): Promise<{ bytes: Buffer; mime: string }> {
  const allowed = kind === "audio" ? AUDIO_TYPES : IMAGE_TYPES;
  const maxBytes = kind === "audio" ? config.maxAudioBytes : config.maxImageBytes;
  const what = kind === "audio" ? "Audio" : "Image";
  const headers = { Authorization: `Bearer ${config.whatsapp.token}` };
  const meta = await fetchImpl(`${GRAPH}/${encodeURIComponent(mediaId)}`, { headers, signal: AbortSignal.timeout(10_000) });
  if (!meta.ok) throw new Error(`WhatsApp media lookup ${meta.status}`);
  const info = (await meta.json()) as { url?: string; mime_type?: string; file_size?: number };
  const mime = String(info.mime_type ?? "").split(";")[0]!.trim().toLowerCase();
  if (!info.url || !allowed.includes(mime)) throw new Error(`Unsupported media type ${mime || "unknown"}`);
  if (Number(info.file_size) > maxBytes) throw new Error(`${what} too large`);
  const file = await fetchImpl(info.url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!file.ok) throw new Error(`WhatsApp media download ${file.status}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw new Error(`${what} empty or too large`);
  return { bytes, mime };
}
