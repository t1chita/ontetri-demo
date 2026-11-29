import { Quote } from "./fees.js";

/**
 * Order lifecycle. Each step is visible on the "behind the scenes" screen.
 *
 * awaiting_payment -> paid -> on_chain -> exchanged -> paid_out -> confirmed
 *                        \-> waiting_for_recipient_details (until the recipient adds a card/IBAN) -> paid_out
 * Any step before paid_out can go to -> refunded or cancelled.
 */
export type OrderStatus =
  | "awaiting_payment"
  | "paid"
  | "on_chain"
  | "exchanged"
  | "waiting_for_recipient_details"
  | "paid_out"
  | "confirmed"
  | "cancelled"
  | "refunded";

const allowed: Record<OrderStatus, OrderStatus[]> = {
  awaiting_payment: ["paid", "cancelled"],
  paid: ["on_chain", "refunded"],
  on_chain: ["exchanged", "refunded"],
  exchanged: ["paid_out", "waiting_for_recipient_details", "refunded"],
  waiting_for_recipient_details: ["paid_out", "refunded"],
  paid_out: ["confirmed"],
  confirmed: [],
  cancelled: [],
  refunded: [],
};

export interface OrderEvent {
  at: string;
  status: OrderStatus;
  note: string;
  link?: string;
}

export interface Order {
  id: string;
  senderPhone: string;
  recipientId: string;
  quote: Quote;
  status: OrderStatus;
  createdAt: string;
  events: OrderEvent[];
  chainTx?: { signature: string; explorerUrl: string; mode: "devnet" | "simulated" | "circle"; ref?: string };
  payoutRef?: string;
  /** Long random token in the payment link (/pay/<token>); the order id is never in a URL. */
  payToken?: string;
  /** The payment link stops working after this time. */
  payLinkExpiresAt?: string;
  /** When the sender was last told in chat that a payment failed, and how many times; limits repeat notices. */
  failureNotice?: { at: string; count: number };
  /** Stripe PaymentIntent for the current quote (Stripe mode only). */
  stripePaymentIntentId?: string;
  /** Stripe PaymentIntent for a SEPA bank transfer (virtual IBAN), if the sender chose that. */
  stripeBankIntentId?: string;
  /** Tink payment request, if the sender chose pay by bank. */
  tinkPaymentRequestId?: string;
  /** Real Stripe processing fee for this payment, from its balance transaction. */
  stripeFeeCents?: number;
  stripeFeeNote?: string; // e.g. "14.84 CHF, account settles in CHF"
  /** Extra card fee the sender paid on top of the quote (0 or absent for bank transfer). */
  cardExtraCents?: number;
  /** Cost breakdown of the money path, filled in as the pipeline runs. */
  economics?: import("./economics.js").Economics;
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return allowed[from].includes(to);
}

export function transition(order: Order, to: OrderStatus, note: string, link?: string): Order {
  if (!canTransition(order.status, to)) {
    throw new Error(`Order ${order.id}: cannot go from ${order.status} to ${to}`);
  }
  order.status = to;
  order.events.push({ at: new Date().toISOString(), status: to, note, link });
  return order;
}

export const statusLabel: Record<OrderStatus, string> = {
  awaiting_payment: "Waiting for payment",
  paid: "Paid by card",
  on_chain: "Sent on Solana",
  exchanged: "Exchanged by Georgian partner",
  waiting_for_recipient_details: "Waiting for recipient's card",
  paid_out: "Paid out to recipient",
  confirmed: "Recipient confirmed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
