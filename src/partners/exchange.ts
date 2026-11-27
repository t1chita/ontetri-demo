import crypto from "node:crypto";

/**
 * Simulated Georgian exchange (an NBG-registered crypto provider in real life).
 * It receives test EURC and either converts to lari at the NBG rate or keeps euros,
 * then pays out to the recipient's card or IBAN.
 *
 * Real integration later: the partner's business API (deposit address per order,
 * conversion, payout webhook). See docs/ARCHITECTURE.md.
 */
export async function exchangeAndPayout(args: {
  orderId: string;
  payoutCents: number;
  currency: "GEL" | "EUR";
  destination: { kind: "card" | "iban"; masked: string; bank: string };
  delayMs?: number;
}): Promise<{ payoutRef: string }> {
  await new Promise((r) => setTimeout(r, args.delayMs ?? 1200));
  return { payoutRef: `PAYOUT-${crypto.randomBytes(3).toString("hex").toUpperCase()}` };
}

/** Very light card/IBAN check for the demo (Luhn for cards, GE + 20 chars for IBAN). */
export function parsePayoutDetails(input: string): { kind: "card" | "iban"; masked: string; bank: string } | null {
  const clean = input.replace(/\s|-/g, "").toUpperCase();
  if (/^GE\d{2}[A-Z]{2}\d{16}$/.test(clean)) {
    const bankCode = clean.slice(4, 6);
    const bank = bankCode === "TB" ? "TBC" : bankCode === "BG" ? "Bank of Georgia" : "Georgian bank";
    return { kind: "iban", masked: `${clean.slice(0, 6)}…${clean.slice(-4)}`, bank };
  }
  if (/^\d{16}$/.test(clean) && luhn(clean)) {
    return { kind: "card", masked: `•••• ${clean.slice(-4)}`, bank: "BOG/TBC card" };
  }
  return null;
}

function luhn(num: string): boolean {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}
