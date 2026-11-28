import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bs58 from "bs58";
import { config } from "../config.js";

export interface ChainTransfer {
  signature: string;
  explorerUrl: string;
  mode: "devnet" | "simulated" | "circle";
  ref?: string; // provider reference (Circle transfer id)
  feeLamports: number; // network fee actually paid (5,000 lamports is Solana's base fee per signature)
}

/** Test euro token: 6 decimals like Circle's EURC. Created by `npm run solana:setup`. */
export const TOKEN_DECIMALS = 6;
const stateFile = () => path.join(config.dataDir, "solana.json");

export interface SolanaState {
  mint: string;
  company: number[]; // secret key of OnTetri's company wallet
  exchange: string; // public key of the (simulated) Georgian exchange wallet
}

export function loadSolanaState(): SolanaState | null {
  const f = stateFile();
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")) as SolanaState;
  // On a host without the file (e.g. Railway), the same JSON can come from SOLANA_STATE_JSON, plain or base64.
  const raw = process.env.SOLANA_STATE_JSON?.trim();
  if (!raw) return null;
  const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(json) as SolanaState;
}

export function saveSolanaState(s: SolanaState) {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(stateFile(), JSON.stringify(s, null, 2));
}

/**
 * Moves `amountCents` worth of test euro token from OnTetri's wallet to the exchange's wallet.
 * One euro cent = 10,000 base units (6 decimals).
 */
export async function sendTestToken(amountCents: number): Promise<ChainTransfer> {
  if (config.solanaMode === "simulated") {
    const signature = bs58.encode(crypto.randomBytes(64));
    return { signature, explorerUrl: "", mode: "simulated", feeLamports: 5000 };
  }
  const state = loadSolanaState();
  if (!state) throw new Error("Solana not set up. Run: npm run solana:setup");

  const web3 = await import("@solana/web3.js");
  const spl = await import("@solana/spl-token");
  const connection = new web3.Connection(config.solanaRpcUrl, "confirmed");
  const company = web3.Keypair.fromSecretKey(Uint8Array.from(state.company));
  const mint = new web3.PublicKey(state.mint);
  const exchange = new web3.PublicKey(state.exchange);

  const from = await spl.getOrCreateAssociatedTokenAccount(connection, company, mint, company.publicKey);
  const to = await spl.getOrCreateAssociatedTokenAccount(connection, company, mint, exchange);
  const units = BigInt(amountCents) * 10n ** BigInt(TOKEN_DECIMALS - 2);
  const signature = await spl.transfer(connection, company, from.address, to.address, company, units);
  // Read the real fee from the confirmed transaction (falls back to the base fee if the node is slow).
  let feeLamports = 5000;
  try {
    const tx = await connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    feeLamports = tx?.meta?.fee ?? feeLamports;
  } catch {}
  return {
    signature,
    explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    mode: "devnet",
    feeLamports,
  };
}

/**
 * The "EUR -> EURC -> Solana -> exchange" step. RAMP_PROVIDER=circle uses Circle Mint (real EURC, sandbox on devnet);
 * otherwise our own test token. If Circle fails (empty balance, address not verified yet), the demo falls back to
 * the test token and says so, instead of refunding the customer.
 */
export async function sendToExchange(amountCents: number): Promise<ChainTransfer & { fallbackReason?: string }> {
  if (config.rampProvider === "circle" && config.circle.apiKey) {
    const exchange = loadSolanaState()?.exchange;
    try {
      if (!exchange) throw new Error("no exchange wallet configured");
      const { sendViaCircle } = await import("./circle.js");
      return await sendViaCircle(amountCents, exchange);
    } catch (err) {
      const t = await sendTestToken(amountCents);
      return { ...t, fallbackReason: (err as Error).message };
    }
  }
  return sendTestToken(amountCents);
}
