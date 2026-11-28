import Stripe from "stripe";
import { config } from "../config.js";
import { store } from "../state.js";
import { Order } from "../domain/order.js";
import { User } from "../domain/store.js";
import { assertPayable, markPaid, msg, PayError } from "./service.js";

/**
 * Stripe in TEST mode. OnTetri never sees card numbers: the Payment Element and the
 * Express Checkout Element (Apple Pay / Google Pay) run on Stripe's side, and the order is
 * marked paid only after the server has checked the PaymentIntent with Stripe.
 */
let client: Stripe | null = null;
export const stripe = () => (client ??= new Stripe(config.stripe.secretKey));
export function _setStripeClient(c: unknown) {
  client = c as Stripe;
}

async function ensureCustomer(user: User): Promise<string> {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const c = await stripe().customers.create({ name: user.name, metadata: { ontetri_sender: user.phone } });
  user.stripeCustomerId = c.id;
  store.save();
  return c.id;
}

/** The sender's saved card, if any (for the one-tap "გადახდა •••• 4242" button). */
export async function savedCard(user: User): Promise<{ id: string; last4: string; brand: string } | null> {
  if (!user.stripeCustomerId) return null;
  const list = await stripe().paymentMethods.list({ customer: user.stripeCustomerId, type: "card", limit: 1 });
  const pm = list.data[0];
  return pm?.card ? { id: pm.id, last4: pm.card.last4, brand: pm.card.brand } : null;
}

const intentParams = (order: Order, customer: string): Stripe.PaymentIntentCreateParams => ({
  amount: order.quote.totalCents,
  currency: "eur",
  customer,
  setup_future_usage: "off_session", // saves the card for one-tap repeat
  automatic_payment_methods: { enabled: true },
  description: `OnTetri transfer ${order.id} (test)`,
  metadata: { orderId: order.id },
});

/** Client secret for the Payment Element. Reuses the intent for the current quote; one intent per quote. */
export async function intentForOrder(order: Order): Promise<string> {
  assertPayable(order);
  const user = store.user(order.senderPhone);
  const customer = await ensureCustomer(user);
  if (order.stripePaymentIntentId) {
    const pi = await stripe().paymentIntents.retrieve(order.stripePaymentIntentId);
    if (pi.amount === order.quote.totalCents && pi.status !== "canceled" && pi.client_secret) return pi.client_secret;
  }
  const pi = await stripe().paymentIntents.create(intentParams(order, customer), {
    idempotencyKey: `${order.id}-${order.quote.expiresAt}`,
  });
  order.stripePaymentIntentId = pi.id;
  store.save();
  return pi.client_secret!;
}

/** One-tap repeat with the saved card. Returns a client secret when the bank asks for 3-D Secure. */
export async function payWithSavedCard(order: Order): Promise<{ status: string; clientSecret?: string }> {
  assertPayable(order);
  const user = store.user(order.senderPhone);
  const card = await savedCard(user);
  if (!card) throw new PayError(400, msg.noSavedCard);
  const pi = await stripe().paymentIntents.create(
    {
      ...intentParams(order, user.stripeCustomerId!),
      // No redirect-based methods: the saved card confirms here, or asks for 3-D Secure on the page.
      automatic_payment_methods: { enabled: true, allow_redirects: "never" },
      payment_method: card.id,
      confirm: true,
    },
    { idempotencyKey: `${order.id}-${order.quote.expiresAt}-saved` },
  );
  order.stripePaymentIntentId = pi.id;
  store.save();
  if (pi.status === "succeeded") {
    await settleIntent(pi.id);
    return { status: "succeeded" };
  }
  return { status: pi.status, clientSecret: pi.client_secret ?? undefined };
}

/**
 * Marks the order paid only if Stripe says the intent succeeded for exactly the quoted amount in euros.
 * Called from the webhook and from the page's return; whichever comes first wins, the other is a no-op.
 */
export async function settleIntent(paymentIntentId: string): Promise<{ paid: boolean; order?: Order }> {
  const pi = await stripe().paymentIntents.retrieve(paymentIntentId, { expand: ["payment_method", "latest_charge.balance_transaction"] });
  const order = store.orders.get(String(pi.metadata?.orderId ?? ""));
  if (!order) return { paid: false };
  if (pi.status !== "succeeded" || pi.currency !== "eur" || pi.amount !== order.quote.totalCents) {
    return { paid: order.status !== "awaiting_payment", order };
  }
  const pm = typeof pi.payment_method === "object" ? pi.payment_method : null;
  const last4 = pm?.card?.last4;
  const wallet = pm?.card?.wallet?.type;
  if (last4) store.user(order.senderPhone).savedCard = `•••• ${last4}`;
  // Real processing fee Stripe charged (test mode computes it like live). Only used when it's in euros.
  const charge = typeof pi.latest_charge === "object" ? pi.latest_charge : null;
  const bt = charge && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
  applyFee(order, bt);
  const how = wallet ? `${wallet.replace("_", " ")} •••• ${last4}` : last4 ? `card •••• ${last4}` : "Stripe";
  markPaid(order, `Stripe test payment, ${how} (${pi.id})`);
  return { paid: true, order };
}

/** Verifies and parses a webhook. Without STRIPE_WEBHOOK_SECRET the event id is re-fetched from Stripe instead. */
export async function parseWebhook(raw: Buffer, signature: string | undefined): Promise<Stripe.Event> {
  if (config.stripe.webhookSecret) {
    return stripe().webhooks.constructEvent(raw, signature ?? "", config.stripe.webhookSecret);
  }
  const claimed = JSON.parse(raw.toString("utf8")) as { id?: string };
  // No secret: don't trust the body, ask Stripe for the event by id.
  return stripe().events.retrieve(String(claimed.id ?? ""));
}

/** Stores Stripe's real fee in EUR cents. A non-EUR account (e.g. CHF) is converted with Stripe's own rate. */
function applyFee(order: Order, bt: Stripe.BalanceTransaction | null) {
  if (!bt) return false;
  if (bt.currency === "eur") order.stripeFeeCents = bt.fee;
  else if (bt.exchange_rate) {
    order.stripeFeeCents = Math.round(bt.fee / bt.exchange_rate);
    order.stripeFeeNote = `${(bt.fee / 100).toFixed(2)} ${bt.currency.toUpperCase()}, account settles in ${bt.currency.toUpperCase()}`;
  } else return false;
  return true;
}

/** The balance transaction appears a moment after the charge; try a few times before giving up. */
export async function fetchStripeFee(order: Order, tries = 4): Promise<void> {
  if (!order.stripePaymentIntentId || order.stripeFeeCents !== undefined) return;
  for (let i = 0; i < tries; i++) {
    const pi = await stripe().paymentIntents.retrieve(order.stripePaymentIntentId, { expand: ["latest_charge.balance_transaction"] });
    const charge = typeof pi.latest_charge === "object" ? pi.latest_charge : null;
    const bt = charge && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
    if (applyFee(order, bt)) return;
    await new Promise((r) => setTimeout(r, 1500));
  }
}
