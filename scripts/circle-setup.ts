/**
 * One-time Circle sandbox setup for RAMP_PROVIDER=circle:
 *  1. links a test EUR bank account (sandbox data)
 *  2. mock-wires EUR into the Circle business balance (sandbox only; lands within minutes)
 *  3. registers the Georgian exchange's Solana wallet (from .data/solana.json) as a verified recipient
 * Run again any time: it reuses what exists and tops the balance up to at least TOPUP_EUR.
 */
import crypto from "node:crypto";
import { circle, circleEurBalanceCents } from "../src/chain/circle.js";
import { loadSolanaState } from "../src/chain/solana.js";
import { config } from "../src/config.js";

const TOPUP_EUR = Number(process.env.TOPUP_EUR ?? 10000);

async function main() {
  if (!config.circle.apiKey) throw new Error("Set CIRCLE_API_KEY (sandbox) in .env first");
  const exchange = loadSolanaState()?.exchange;
  if (!exchange) throw new Error("Run npm run solana:setup first (creates the exchange wallet)");

  let banks = await circle<{ id: string; trackingRef: string }[]>("/v1/businessAccount/banks/wires");
  if (!banks.length) {
    await circle("/v1/businessAccount/banks/wires", {
      method: "POST",
      body: {
        idempotencyKey: crypto.randomUUID(),
        iban: "DE31100400480532013000",
        billingDetails: { name: "OnTetri Demo (test)", city: "Tbilisi", country: "GE", line1: "Test street 1", postalCode: "0100" },
        bankAddress: { bankName: "SANDBOX BANK", city: "Frankfurt", country: "DE" },
      },
    });
    banks = await circle("/v1/businessAccount/banks/wires");
  }
  const bank = banks[0];
  const balance = await circleEurBalanceCents();
  console.log(`Circle EUR balance: €${(balance / 100).toFixed(2)}`);
  if (balance < TOPUP_EUR * 100) {
    const ins = await circle<{ trackingRef: string; beneficiaryBank: { accountNumber: string } }>(
      `/v1/businessAccount/banks/wires/${bank.id}/instructions?currency=EUR`,
    );
    await circle("/v1/mocks/payments/wire", {
      method: "POST",
      body: { trackingRef: ins.trackingRef, amount: { amount: TOPUP_EUR.toFixed(2), currency: "EUR" }, beneficiaryBank: { accountNumber: ins.beneficiaryBank.accountNumber } },
    });
    console.log(`Mock wire of €${TOPUP_EUR} sent; it shows up in the balance within a few minutes.`);
  }

  const addrs = await circle<{ id: string; address: string; status: string }[]>("/v1/businessAccount/wallets/addresses/recipient");
  let entry = addrs.find((a) => a.address === exchange);
  if (!entry) {
    entry = await circle("/v1/businessAccount/wallets/addresses/recipient", {
      method: "POST",
      body: { idempotencyKey: crypto.randomUUID(), address: exchange, chain: "SOL", currency: "EUR", description: "OnTetri test Georgian exchange (devnet)" },
    });
  }
  console.log(`Exchange address ${exchange}: ${entry!.status} (id ${entry!.id})`);
  console.log("When it is active, set RAMP_PROVIDER=circle (and optionally CIRCLE_RECIPIENT_ADDRESS_ID) and restart.");
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
