import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "../config.js";
import { Order } from "./order.js";
import { Ledger, LedgerEntry } from "./ledger.js";
import type { OutMessage } from "../channels/types.js";
import { Quote } from "./fees.js";
import type { Intent } from "../agent/intent.js";

export interface Recipient {
  id: string;
  ownerPhone: string; // the sender who added this recipient
  name: string;
  phone: string;
  /** Filled by the recipient themself, never typed by the sender. */
  payout?: { kind: "card" | "iban"; masked: string; bank: string };
  inviteToken: string;
}

export type Step =
  | "idle"
  | "need_amount"
  | "need_recipient"
  | "need_recipient_phone"
  | "need_payout_currency"
  | "awaiting_confirm";

export interface Draft {
  amountCents?: number;
  /** Exact lari amount for the recipient ("1600 ლარი"); the euro amount is worked out at quote time. */
  targetGelCents?: number;
  recipientId?: string;
  newRecipientName?: string;
  payoutCurrency?: "GEL" | "EUR";
  quote?: Quote;
}

export interface User {
  phone: string;
  name?: string;
  kycVerified: boolean;
  savedCard?: string; // masked, e.g. "•••• 4242"
  stripeCustomerId?: string; // Stripe test-mode customer, holds the saved card for one-tap repeat
  step: Step;
  draft: Draft;
  /** ISO time of the user's last message; unconfirmed drafts expire after 30 minutes of silence. */
  lastSeenAt?: string;
  history: { role: "user" | "assistant"; text: string }[];
  /** ISO time until which a real person handles this chat and the bot stays quiet ("ოპერატორი"). */
  handoffUntil?: string;
  /** Actual WhatsApp inbound time, never simulator activity. */
  lastWhatsAppAt?: string;
  pendingRecipientMessages?: OutMessage[];
  /** Delivery may have started; retained for operator review, never blindly replayed. */
  uncertainRecipientMessages?: OutMessage[];
  recipientTemplateAt?: string;
  /** A recipient name read from a photo, waiting for the customer's yes/no. Never used before they confirm. */
  pendingImageName?: { name: string; at: string };
  /** What a voice note asked for, amount included, waiting for the customer to confirm the amount with a button. */
  pendingVoiceAmount?: { intent: Intent; at: string };
  /** The customer's latest photo (WhatsApp media id + safe summary), passed to the operator on hand-off. Never set for card photos. */
  lastImage?: { mediaId: string; summary: string; at: string };
}

interface Snapshot {
  users: User[];
  recipients: Recipient[];
  orders: Order[];
  ledger: LedgerEntry[];
}

export const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(5).toString("hex")}`;

/** In-memory store with a JSON file snapshot. Fine for a demo; a real service uses Postgres. */
export class Store {
  users = new Map<string, User>();
  recipients = new Map<string, Recipient>();
  orders = new Map<string, Order>();
  ledger = new Ledger();
  constructor(private file?: string) {}

  static open(): Store {
    const file = path.join(config.dataDir, "store.json");
    const s = new Store(file);
    if (fs.existsSync(file)) {
      const snap = JSON.parse(fs.readFileSync(file, "utf8")) as Snapshot;
      snap.users.forEach((u) => s.users.set(u.phone, u));
      snap.recipients.forEach((r) => s.recipients.set(r.id, r));
      snap.orders.forEach((o) => s.orders.set(o.id, o));
      s.ledger.load(snap.ledger);
    }
    return s;
  }

  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const snap: Snapshot = {
      users: [...this.users.values()],
      recipients: [...this.recipients.values()],
      orders: [...this.orders.values()],
      ledger: this.ledger.entries,
    };
    fs.writeFileSync(this.file, JSON.stringify(snap, null, 2));
  }

  reset() {
    this.users.clear();
    this.recipients.clear();
    this.orders.clear();
    this.ledger.load([]);
    this.save();
  }

  user(phone: string): User {
    let u = this.users.get(phone);
    if (!u) {
      u = { phone, kycVerified: false, step: "idle", draft: {}, history: [] };
      this.users.set(phone, u);
    }
    return u;
  }

  recipientsOf(phone: string): Recipient[] {
    return [...this.recipients.values()].filter((r) => r.ownerPhone === phone);
  }

  recipientByPhone(phone: string): Recipient[] {
    return [...this.recipients.values()].filter((r) => r.phone === phone);
  }

  lastOrderOf(phone: string): Order | undefined {
    return [...this.orders.values()]
      .filter((o) => o.senderPhone === phone && o.status !== "cancelled")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  }
}
