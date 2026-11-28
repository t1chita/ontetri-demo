import { Cents } from "./money.js";

/**
 * Minimal double-entry ledger, in EUR cents. Every movement is two lines that sum to zero,
 * so we can always prove where each cent is.
 *
 * Accounts:
 *  card_clearing        money collected by the on-ramp from the sender's card, not yet converted
 *  customer_liability   what we owe to the recipient
 *  fee_revenue          OnTetri's fee
 *  eurc_in_transit      stablecoin sent on Solana, not yet paid out
 */
export type Account = "card_clearing" | "customer_liability" | "fee_revenue" | "eurc_in_transit" | "processing_costs";

export interface LedgerEntry {
  id: number;
  orderId: string;
  at: string;
  memo: string;
  debit: Account;
  credit: Account;
  amountCents: Cents;
}

export class Ledger {
  entries: LedgerEntry[] = [];
  private seq = 1;

  post(orderId: string, memo: string, debit: Account, credit: Account, amountCents: Cents): LedgerEntry {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Ledger amount must be positive cents");
    const e = { id: this.seq++, orderId, at: new Date().toISOString(), memo, debit, credit, amountCents };
    this.entries.push(e);
    return e;
  }

  /** Balance as debits minus credits. */
  balance(account: Account, orderId?: string): Cents {
    let b = 0;
    for (const e of this.entries) {
      if (orderId && e.orderId !== orderId) continue;
      if (e.debit === account) b += e.amountCents;
      if (e.credit === account) b -= e.amountCents;
    }
    return b;
  }

  balances(orderId?: string): Record<Account, Cents> {
    const accts: Account[] = ["card_clearing", "customer_liability", "fee_revenue", "eurc_in_transit", "processing_costs"];
    return Object.fromEntries(accts.map((a) => [a, this.balance(a, orderId)])) as Record<Account, Cents>;
  }

  /** Always true for a correct double-entry ledger: all balances sum to zero. */
  isBalanced(): boolean {
    const b = this.balances();
    return Object.values(b).reduce((s, v) => s + v, 0) === 0;
  }

  load(entries: LedgerEntry[]) {
    this.entries = entries;
    this.seq = entries.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  }
}
