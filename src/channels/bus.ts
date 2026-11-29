import { EventEmitter } from "node:events";
import { ChatLine, OutMessage } from "./types.js";
import { sendTemplate, sendWhatsApp } from "./whatsapp.js";
import { store } from "../state.js";
import { config } from "../config.js";

/**
 * Every chat line (in and out) goes through here, so the simulator and the
 * "behind the scenes" screen can show it live. When WhatsApp is enabled,
 * outgoing messages are also sent through the WhatsApp Cloud API.
 */
class Bus extends EventEmitter {
  lines: ChatLine[] = [];
  private seq = 1;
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
    this.emit("chat", line);
    return line;
  }

  async send(msg: OutMessage) {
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
        return;
      }
    }
    this.record("out", msg);
    if (config.whatsapp.enabled && !msg.to.startsWith("sim:") && !this.simPhones.has(msg.to)) {
      try {
        await sendWhatsApp(msg);
      } catch (err) {
        console.error("WhatsApp send failed:", (err as Error).message);
      }
    }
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
    this.emit("reset");
  }
}

export const bus = new Bus();
