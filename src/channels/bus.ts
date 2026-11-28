import { EventEmitter } from "node:events";
import { ChatLine, OutMessage } from "./types.js";
import { sendWhatsApp } from "./whatsapp.js";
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
    this.record("out", msg);
    if (config.whatsapp.enabled && !msg.to.startsWith("sim:") && !this.simPhones.has(msg.to)) {
      try {
        await sendWhatsApp(msg);
      } catch (err) {
        console.error("WhatsApp send failed:", (err as Error).message);
      }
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
