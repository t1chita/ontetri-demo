/**
 * One-time Solana devnet setup for the demo:
 *  1. creates OnTetri's company wallet and asks devnet for free SOL (for fees)
 *  2. creates a test euro token "tEURC" with 6 decimals (like Circle's EURC)
 *  3. mints 100,000 tEURC to the company wallet
 *  4. creates the (simulated) Georgian exchange wallet
 * Saves everything to .data/solana.json. Then set SOLANA_MODE=devnet in .env.
 *
 * Why our own token: Circle's devnet EURC faucet needs a browser and a captcha.
 * Our token behaves the same way on chain. Swap in real EURC later by changing the mint.
 */
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { config } from "../src/config.js";
import { loadSolanaState, saveSolanaState, TOKEN_DECIMALS } from "../src/chain/solana.js";

async function main() {
  const connection = new Connection(config.solanaRpcUrl, "confirmed");
  const existing = loadSolanaState();
  const company = existing ? Keypair.fromSecretKey(Uint8Array.from(existing.company)) : Keypair.generate();
  console.log("Company wallet:", company.publicKey.toBase58());

  const balance = await connection.getBalance(company.publicKey);
  if (balance < 0.5 * LAMPORTS_PER_SOL) {
    console.log("Requesting 1 devnet SOL...");
    try {
      const sig = await connection.requestAirdrop(company.publicKey, LAMPORTS_PER_SOL);
      await connection.confirmTransaction(sig, "confirmed");
    } catch (e) {
      console.error(
        "Airdrop failed (devnet faucet is often rate-limited).\n" +
          `Get free devnet SOL at https://faucet.solana.com for ${company.publicKey.toBase58()} and run this again.`,
      );
      saveSolanaState({ mint: existing?.mint ?? "", company: Array.from(company.secretKey), exchange: existing?.exchange ?? "" });
      process.exit(1);
    }
  }

  let mint = existing?.mint;
  if (!mint) {
    console.log("Creating test euro token (tEURC)...");
    mint = (await createMint(connection, company, company.publicKey, null, TOKEN_DECIMALS)).toBase58();
  }
  const exchange = existing?.exchange || Keypair.generate().publicKey.toBase58();
  saveSolanaState({ mint, company: Array.from(company.secretKey), exchange });

  const { PublicKey } = await import("@solana/web3.js");
  const ata = await getOrCreateAssociatedTokenAccount(connection, company, new PublicKey(mint), company.publicKey);
  const amount = await connection.getTokenAccountBalance(ata.address);
  if (Number(amount.value.uiAmount ?? 0) < 1000) {
    console.log("Minting 100,000 tEURC to the company wallet...");
    await mintTo(connection, company, new PublicKey(mint), ata.address, company, 100_000n * 10n ** BigInt(TOKEN_DECIMALS));
  }

  console.log("\nDone ✅");
  console.log("Token (mint):    ", mint, `https://explorer.solana.com/address/${mint}?cluster=devnet`);
  console.log("Exchange wallet: ", exchange);
  console.log("Now set SOLANA_MODE=devnet in .env and restart the server.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
