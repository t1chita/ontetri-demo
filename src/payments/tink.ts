import { config } from "../config.js";
import { store } from "../state.js";
import { Order } from "../domain/order.js";
import { assertPayable, markPaid, PayError } from "./service.js";

/**
 * Tink Payment Initiation ("pay by bank"), sandbox. The sender picks their Italian bank in Tink Link,
 * approves the transfer in the bank's app, and Tink sends them back to /pay/tink/callback.
 * No card network: the production route for cheap bank payments from Italy.
 *
 * In production the destination IBAN is the licensed partner's collection account; in the demo it is
 * TINK_DESTINATION_IBAN (no money moves in Tink's sandbox).
 */
const API = "https://api.tink.com";

async function token(): Promise<string> {
  const res = await fetch(`${API}/api/v1/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.tink.clientId,
      client_secret: config.tink.clientSecret,
      grant_type: "client_credentials",
      scope: "payment:read,payment:write",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json()) as { access_token?: string; errorMessage?: string };
  if (!res.ok || !data.access_token) throw new Error(`Tink token failed: ${data.errorMessage ?? res.status}`);
  return data.access_token;
}

export const tinkRedirectUri = () => `${config.publicUrl}/pay/tink/callback`;

/** Creates a payment request for the order and returns the Tink Link URL to send the sender to. */
export async function tinkLinkForOrder(order: Order): Promise<string> {
  assertPayable(order);
  const t = await token();
  const res = await fetch(`${API}/api/v1/payments/requests`, {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      destinations: [{ accountNumber: config.tink.destinationIban, type: "iban" }],
      amount: order.quote.totalCents / 100,
      currency: "EUR",
      market: config.tink.market,
      recipientName: "OnTetri",
      sourceMessage: "OnTetri",
      remittanceInformation: { type: "UNSTRUCTURED", value: `ONTETRI ${order.id}` },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const pr = (await res.json()) as { id?: string; errorMessage?: string };
  if (!res.ok || !pr.id) throw new PayError(502, "ბანკით გადახდა ახლა ვერ დავიწყეთ. სცადეთ IBAN-ით ან ბარათით.");
  order.tinkPaymentRequestId = pr.id;
  store.save();
  const q = new URLSearchParams({
    client_id: config.tink.clientId,
    redirect_uri: tinkRedirectUri(),
    market: config.tink.market,
    locale: "en_US",
    payment_request_id: pr.id,
    state: order.payToken ?? "",
  });
  return `https://link.tink.com/1.0/pay/?${q}`;
}

const DONE = new Set(["SENT", "EXECUTED", "SETTLED", "SIGNED"]);

/**
 * Checks the payment request with Tink (never trusts the redirect alone) and marks the order paid
 * when the bank has accepted the transfer. Returns the order, or null when it isn't one of ours.
 */
export async function settleTink(paymentRequestId: string): Promise<{ order: Order | null; paid: boolean; status?: string }> {
  const order = [...store.orders.values()].find((o) => o.tinkPaymentRequestId === paymentRequestId) ?? null;
  if (!order) return { order: null, paid: false };
  if (order.status !== "awaiting_payment") return { order, paid: true };
  const t = await token();
  const res = await fetch(`${API}/api/v1/payments/requests/${paymentRequestId}/transfers`, {
    headers: { Authorization: `Bearer ${t}` },
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json()) as { paymentRequestCreatedTransfers?: { status: string }[] };
  const transfers = data.paymentRequestCreatedTransfers ?? [];
  const status = transfers.at(-1)?.status;
  if (status && DONE.has(status)) {
    order.stripeFeeCents = 0; // no card fee; the pay-by-bank provider's own price is still to be quoted
    order.stripeFeeNote = "Tink pay by bank: no card fee (provider price to be quoted)";
    markPaid(order, `Tink pay by bank (sandbox), transfer ${status.toLowerCase()} (${paymentRequestId})`);
    return { order, paid: true, status };
  }
  return { order, paid: false, status };
}
