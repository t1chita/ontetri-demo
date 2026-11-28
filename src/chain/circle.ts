import crypto from "node:crypto";
import { config } from "../config.js";
import type { ChainTransfer } from "./solana.js";

/**
 * Circle Mint (sandbox): the production-style on-ramp. Euros sit in OnTetri's Circle business balance
 * (funded by wire; in the sandbox by Circle's mock wire), and Circle sends real EURC on Solana to the
 * Georgian exchange's address. In the sandbox that is Solana devnet.
 *
 * One-time setup: `npm run circle:setup` (links a test bank, mock-wires EUR, registers the exchange address).
 */
const BASE = () => "https://api-sandbox.circle.com"; // sandbox only (config refuses live keys)

export async function circle<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${BASE()}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${config.circle.apiKey}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { data?: T; message?: string };
  if (!res.ok) throw new Error(`Circle ${path} HTTP ${res.status}: ${data.message ?? ""}`);
  return data.data as T;
}

export const eurAmount = (cents: number) => (cents / 100).toFixed(2);

/** EUR available in the Circle business balance, in cents. */
export async function circleEurBalanceCents(): Promise<number> {
  const b = await circle<{ available: { amount: string; currency: string }[] }>("/v1/businessAccount/balances");
  const eur = b.available.find((x) => x.currency === "EUR");
  return eur ? Math.round(Number(eur.amount) * 100) : 0;
}

/** The verified address book entry for the exchange wallet (CIRCLE_RECIPIENT_ADDRESS_ID, or found by address). */
async function recipientAddressId(exchangeAddress: string): Promise<string> {
  if (config.circle.recipientAddressId) return config.circle.recipientAddressId;
  const list = await circle<{ id: string; address: string; chain: string; currency: string; status: string }[]>(
    "/v1/businessAccount/wallets/addresses/recipient",
  );
  const hit = list.find((a) => a.address === exchangeAddress && a.chain === "SOL" && a.currency === "EUR" && a.status === "active");
  if (!hit) throw new Error("Exchange address is not verified in Circle yet (run npm run circle:setup and wait for it to become active)");
  return hit.id;
}

/**
 * Sends `amountCents` of EURC from the Circle balance to the exchange's Solana address and waits
 * (up to ~90 s) for the on-chain transaction hash.
 */
export async function sendViaCircle(amountCents: number, exchangeAddress: string): Promise<ChainTransfer> {
  const addressId = await recipientAddressId(exchangeAddress);
  const transfer = await circle<{ id: string; status: string }>("/v1/businessAccount/transfers", {
    method: "POST",
    body: {
      idempotencyKey: crypto.randomUUID(),
      destination: { type: "verified_blockchain", addressId },
      amount: { amount: eurAmount(amountCents), currency: "EUR" },
    },
  });
  for (let i = 0; i < 30; i++) {
    const t = await circle<{ status: string; transactionHash?: string; errorCode?: string }>(`/v1/businessAccount/transfers/${transfer.id}`);
    if (t.status === "failed") throw new Error(`Circle transfer failed: ${t.errorCode ?? "unknown"}`);
    if (t.status === "complete" && t.transactionHash) {
      const cluster = "?cluster=devnet";
      return {
        signature: t.transactionHash,
        explorerUrl: `https://explorer.solana.com/tx/${t.transactionHash}${cluster}`,
        mode: "circle",
        feeLamports: 0, // Circle pays the network fee
        ref: transfer.id,
      };
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error(`Circle transfer ${transfer.id} still pending after 90 s`);
}
