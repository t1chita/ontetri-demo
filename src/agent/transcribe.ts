import { config } from "../config.js";

/**
 * Turns a customer's voice note into text. Like the photo reader, it only says what was heard:
 * the transcript then goes through the normal chat flow, and the app decides what to say and do.
 */
export interface Transcript {
  text: string;
  /** False when the recording is silent, noisy or the model was unsure: the caller asks the customer to type. */
  confident: boolean;
}

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const EXT: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/opus": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/webm": "webm",
};

let cooldownUntil = 0;
export function _resetTranscribeState() {
  cooldownUntil = 0;
}

interface Segment {
  avg_logprob?: number;
  no_speech_prob?: number;
}

/** Whisper reports, per segment, how sure it was and how likely the audio held no speech at all. */
export function transcriptFromBody(body: unknown): Transcript {
  const b = (body ?? {}) as { text?: unknown; segments?: Segment[] };
  const text = typeof b.text === "string" ? b.text.replace(/\s+/g, " ").trim() : "";
  const segs = Array.isArray(b.segments) ? b.segments : [];
  const avg = (pick: (s: Segment) => number | undefined) => {
    const xs = segs.map(pick).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
    return xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null;
  };
  const noSpeech = avg((s) => s.no_speech_prob);
  const logprob = avg((s) => s.avg_logprob);
  const confident = Boolean(text) && (noSpeech === null || noSpeech < 0.5) && (logprob === null || logprob > -1);
  return { text, confident };
}

export async function transcribeWithGroq(bytes: Buffer, mime: string, fetchImpl: typeof fetch = fetch): Promise<Transcript> {
  if (cooldownUntil > Date.now()) throw new Error("Groq transcription is cooling down after a rate limit");
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: mime }), `voice.${EXT[mime] ?? "ogg"}`);
  form.append("model", config.groqTranscribeModel);
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  if (config.transcribeLanguage) form.append("language", config.transcribeLanguage);
  const res = await fetchImpl(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const err = await res.text();
    if (res.status === 429) {
      const seconds = Number(res.headers.get("retry-after"));
      cooldownUntil = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000;
    }
    throw new Error(`Groq transcription HTTP ${res.status}: ${err.slice(0, 200)}`);
  }
  return transcriptFromBody(await res.json());
}

const ELEVEN_URL = "https://api.elevenlabs.io/v1/speech-to-text";

/** Scribe reports how sure it was of the language and, per word, of the word itself. */
export function transcriptFromScribe(body: unknown): Transcript {
  const b = (body ?? {}) as { text?: unknown; language_probability?: unknown; words?: { type?: string; logprob?: number }[] };
  const text = typeof b.text === "string" ? b.text.replace(/\s+/g, " ").trim() : "";
  const probs = (Array.isArray(b.words) ? b.words : [])
    .filter((w) => w.type === undefined || w.type === "word")
    .map((w) => w.logprob)
    .filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  const logprob = probs.length ? probs.reduce((a, x) => a + x, 0) / probs.length : null;
  const lang = typeof b.language_probability === "number" ? b.language_probability : null;
  const confident = Boolean(text) && (logprob === null || logprob > -1) && (lang === null || lang >= 0.5);
  return { text, confident };
}

export async function transcribeWithElevenLabs(bytes: Buffer, mime: string, fetchImpl: typeof fetch = fetch): Promise<Transcript> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: mime }), `voice.${EXT[mime] ?? "ogg"}`);
  form.append("model_id", config.elevenLabsSttModel);
  form.append("tag_audio_events", "false");
  // Amounts come back as digits, so "სამოცდაათი" is not left for a later step to convert.
  form.append("numbers_format", "digits");
  if (config.transcribeLanguage) form.append("language_code", config.transcribeLanguage);
  const res = await fetchImpl(ELEVEN_URL, {
    method: "POST",
    headers: { "xi-api-key": config.elevenLabsKey },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs transcription HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return transcriptFromScribe(await res.json());
}

export type Transcriber = (bytes: Buffer, mime: string) => Promise<Transcript>;

/**
 * Tries each transcriber in order (ElevenLabs Scribe, then Groq Whisper) and moves on only when one fails outright.
 * Returns null when none is configured or all failed: the caller must ask the customer to type, never guess what was said.
 */
export async function transcribe(bytes: Buffer, mime: string, engines?: Transcriber | Transcriber[]): Promise<Transcript | null> {
  const chain: Transcriber[] = engines
    ? [engines].flat()
    : [
        ...(config.elevenLabsKey && config.elevenLabsSttModel ? [(b: Buffer, m: string) => transcribeWithElevenLabs(b, m)] : []),
        ...(config.groqKey && config.groqTranscribeModel ? [(b: Buffer, m: string) => transcribeWithGroq(b, m)] : []),
      ];
  for (const run of chain) {
    try {
      return await run(bytes, mime);
    } catch (err) {
      console.warn("[voice] could not transcribe the voice note:", (err as Error).message);
    }
  }
  return null;
}
