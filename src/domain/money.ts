/** All money is handled in integer cents to avoid floating point errors. */
export type Cents = number;

export const toCents = (amount: number): Cents => Math.round(amount * 100);
export const fromCents = (c: Cents): number => c / 100;

export function formatEur(c: Cents): string {
  return `€${fromCents(c).toFixed(2)}`;
}
export function formatGel(c: Cents): string {
  return `${fromCents(c).toFixed(2)} ₾`;
}
export function formatAmount(c: Cents, currency: "EUR" | "GEL"): string {
  return currency === "EUR" ? formatEur(c) : formatGel(c);
}
