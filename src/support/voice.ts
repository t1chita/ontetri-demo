import { store } from "../state.js";
import { bus } from "../channels/bus.js";
import { fetchWhatsAppMedia } from "../channels/whatsapp.js";
import { Transcript, transcribe } from "../agent/transcribe.js";
import { config } from "../config.js";
import { ka } from "../copy.js";
import { handleIncoming } from "../conversation.js";
import { inHandoff } from "./handoff.js";
import { scrubCardData } from "./images.js";
import { quality } from "./metrics.js";

/**
 * Voice notes from customers. The recording is turned into text and then handled exactly like a typed message:
 * the customer first sees what was heard, and a price is never confirmed by voice. A silent, noisy or
 * untranscribed recording gets a request to type, never a guess. The audio itself is never stored.
 */
export interface IncomingVoice {
  mediaId: string;
  mime?: string;
}

export interface VoiceDeps {
  fetchMedia?: (mediaId: string) => Promise<{ bytes: Buffer; mime: string }>;
  transcribe?: (bytes: Buffer, mime: string) => Promise<Transcript | null>;
}

export const MAX_HEARD_CHARS = 500;

export async function handleIncomingVoice(from: string, voice: IncomingVoice, profileName?: string, deps: VoiceDeps = {}) {
  const user = store.user(from);
  if (profileName && !user.name) user.name = profileName;
  const op = config.whatsapp.operatorPhone;

  let heard: Transcript | null = null;
  try {
    const { bytes, mime } = await (deps.fetchMedia ?? ((id: string) => fetchWhatsAppMedia(id, fetch, "audio")))(voice.mediaId);
    heard = await (deps.transcribe ?? transcribe)(bytes, mime);
  } catch (err) {
    console.warn(`[voice] ${from}: could not get the voice note:`, (err as Error).message);
  }
  // Spoken card numbers are masked before the text is shown, stored or passed on.
  const text = heard ? scrubCardData(heard.text.replace(/\s+/g, " ").trim()).slice(0, MAX_HEARD_CHARS) : "";
  const clear = Boolean(heard?.confident && text);
  quality.track(clear ? "voice:understood" : heard ? "voice:unclear" : "voice:unavailable");
  console.log(`[voice] ${from}: ${clear ? "transcribed" : heard ? "unclear" : "no transcript"}`);

  // A person is already handling this chat: the bot stays quiet and passes on the text and the recording.
  if (inHandoff(user)) {
    quality.person(from);
    bus.record("in", { to: from, text: ka.voiceLine(text || null) });
    user.history.push({ role: "user", text: ka.voiceLine(text || null) });
    if (op) {
      await bus.send({ to: op, operatorNotice: true, text: ka.opVoice(from, user.name, text || null) });
      await bus.send({ to: op, operatorNotice: true, text: "[ხმოვანი]", audio: { mediaId: voice.mediaId } });
    }
    store.save();
    return;
  }

  if (!clear) {
    quality.person(from);
    bus.record("in", { to: from, text: ka.voiceLine(null) });
    user.history.push({ role: "user", text: ka.voiceLine(null) });
    const reply = heard ? ka.voiceUnclear : ka.voiceUnavailable(Boolean(op));
    user.history.push({ role: "assistant", text: reply });
    await bus.send({ to: from, text: reply, ...(op ? { buttons: [{ id: "ოპერატორი", title: "ოპერატორი" }] } : {}) });
    store.save();
    return;
  }

  await handleIncoming(from, text, profileName, { voice: true });
}
