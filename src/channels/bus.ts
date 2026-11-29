import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { ChatLine, OutMessage } from "./types.js";
import { sendTemplate, sendWhatsApp } from "./whatsapp.js";
import { store } from "../state.js";
import { config } from "../config.js";

/**
 * Every chat line (in and out) goes through here, so the simulator and the
 * "behind the scenes" screen can show it live. When WhatsApp is enabled,
 * outgoing messages are also sent through the WhatsApp Cloud API.
 */
export class Bus extends EventEmitter {
  lines: ChatLine[] = [];
  private seq = 1;
  private saveTimer?: NodeJS.Timeout;

  /** With a file, chat lines survive a restart, so the operator inbox keeps its history. */
  constructor(private file?: string) {
    super();
    if (!file) return;
    try {
      if (fs.existsSync(file)) {
        const saved = JSON.parse(fs.readFileSync(file, "utf8")) as ChatLine[];
        if (Array.isArray(saved)) this.lines = saved.slice(-2000);
        this.seq = this.lines.reduce((max, l) => Math.max(max, l.id), 0) + 1;
      }
    } catch (err) {
      console.warn("[chat] could not read saved chat lines, starting empty:", (err as Error).message);
    }
  }

  /** Writes the chat lines to disk now (normally done a moment after the last line). */
  flush() {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    if (!this.file) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.lines));
    } catch (err) {
      console.warn("[chat] could not save chat lines:", (err as Error).message);
    }
  }
  private scheduleSave() {
    if (!this.file || this.saveTimer) return;
    this.saveTimer = setTimeout(() => this.flush(), 1000);
    this.saveTimer.unref();
  }
  /** Phones that only use the chat simulator: replies stay in the simulator, never go to real WhatsApp. */
  private simPhones = new Set<string>();
  private waPhones = new Set<string>();

  markSimulator(phone: string) {
    if (!this.waPhones.has(phone)) this.simPhones.add(phone);
  }
  markWhatsApp(phone: string) {
    this.waPhones.add(phone);
    this.simPhones.delete(phone);
  }
  isSimulator(phone: string) {
    return this.simPhones.has(phone);
  }

  record(direction: "in" | "out", msg: OutMessage): ChatLine {
    const line: ChatLine = { ...msg, id: this.seq++, at: new Date().toISOString(), direction };
    this.lines.push(line);
    if (this.lines.length > 2000) this.lines.shift();
    this.scheduleSave();
    this.emit("chat", line);
    return line;
  }

  /** Returns false only when WhatsApp refused or failed the send (for example outside the 24-hour window). */
  async send(msg: OutMessage): Promise<boolean> {
    const realWhatsApp = config.whatsapp.enabled && !msg.to.startsWith("sim:") && !this.simPhones.has(msg.to);
    if (realWhatsApp && msg.recipientNotification) {
      const user = store.user(msg.to);
      const lastInbound = Date.parse(user.lastWhatsAppAt ?? "");
      if (!Number.isFinite(lastInbound) || Date.now() - lastInbound >= 24 * 60 * 60_000) {
        user.pendingRecipientMessages ??= [];
        user.pendingRecipientMessages.push(msg);
        store.save();
        if (Date.now() - Date.parse(user.recipientTemplateAt ?? "1970-01-01") >= 60 * 60_000) {
          // Reserve before dispatch, so a network timeout cannot cause an immediate duplicate template.
          user.recipientTemplateAt = new Date().toISOString();
          store.save();
          try {
            await sendTemplate(msg.to);
            user.recipientTemplateAt = new Date().toISOString();
            store.save();
            this.record("out", { to: msg.to, text: `[${config.whatsapp.recipientTemplate}]` });
          } catch (err) {
            console.error("Recipient template send failed; details retained:", (err as Error).message);
          }
        }
        return true;
      }
    }
    this.record("out", msg);
    if (config.whatsapp.enabled && !msg.to.startsWith("sim:") && !this.simPhones.has(msg.to)) {
      try {
        await sendWhatsApp(msg);
      } catch (err) {
        console.error("WhatsApp send failed:", (err as Error).message);
        return false;
      }
    }
    return true;
  }

  /** Called only after an actual inbound WhatsApp message reopens its 24-hour window. */
  async flushRecipientMessages(phone: string) {
    const user = store.user(phone);
    const lastInbound = Date.parse(user.lastWhatsAppAt ?? "");
    if (!Number.isFinite(lastInbound) || Date.now() - lastInbound >= 24 * 60 * 60_000) return;
    while (user.pendingRecipientMessages?.length) {
      const msg = user.pendingRecipientMessages[0];
      if (!msg) return;
      try {
        await sendWhatsApp(msg);
      } catch (err) {
        user.uncertainRecipientMessages ??= [];
        user.uncertainRecipientMessages.push(msg);
        user.pendingRecipientMessages.shift();
        store.save();
        console.error("Pending recipient send failed; retained for operator review:", (err as Error).message);
        return;
      }
      user.pendingRecipientMessages.shift();
      store.save();
      this.record("out", msg);
    }
  }

  orderChanged(orderId: string) {
    this.emit("order", orderId);
  }

  clear() {
    this.lines = [];
    this.flush();
    this.emit("reset");
  }
}

export const bus = new Bus(process.env.NODE_ENV === "test" ? undefined : path.join(config.dataDir, "chat.json"));
