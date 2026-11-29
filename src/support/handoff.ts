import { User } from "../domain/store.js";

/**
 * Hand-off to a real person. When a customer writes "ოპერატორი" (or "help", "ადამიანი"…), the bot goes quiet for
 * that chat and forwards every message to the operator's WhatsApp. The operator answers by starting a message with
 * the customer's number. The customer (or the operator) ends it, or it ends by itself after HANDOFF_TTL_MS.
 */
export const HANDOFF_TTL_MS = 2 * 60 * 60_000;

// "ოპერატორი", "ადამიანთან მინდა საუბარი", "operator please"… anywhere in the message; "help"/"დახმარება" only on their own.
const HUMAN_ANYWHERE = /ოპერატორ|ადამიან|\boperator\b|\bhuman\b|\bsupport\b/i;
const HELP_ALONE = /^(დახმარება|help|\/help|\/operator)[.!?\s]*$/i;
const BACK_TO_BOT = /^(ბოტი|ბოტთან|bot|\/bot|დასრულება|end)[.!?\s]*$/i;

export const wantsHuman = (text: string) => HUMAN_ANYWHERE.test(text) || HELP_ALONE.test(text.trim());
export const wantsBot = (text: string) => BACK_TO_BOT.test(text.trim());

export function inHandoff(user: User, now = Date.now()): boolean {
  if (!user.handoffUntil) return false;
  if (Date.parse(user.handoffUntil) <= now) {
    user.handoffUntil = undefined;
    return false;
  }
  return true;
}

export function startHandoff(user: User, now = Date.now()) {
  user.handoffUntil = new Date(now + HANDOFF_TTL_MS).toISOString();
}

export function endHandoff(user: User) {
  user.handoffUntil = undefined;
}

/**
 * Reads an operator's message. "+995599123456 გამარჯობა…" → reply to that customer;
 * "/end +995599123456" → give that chat back to the bot. Anything else → null (operator gets usage help).
 */
export function parseOperatorCommand(text: string): { kind: "reply"; to: string; text: string } | { kind: "end" | "join"; to: string } | null {
  const t = text.trim();
  const join = t.match(/^\/(?:join|take)\s+\+?(\d{8,15})\s*$/i);
  if (join) return { kind: "join", to: `+${join[1]}` };
  const end = t.match(/^\/(?:end|bot|დასრულება)\s+\+?(\d{8,15})\s*$/i);
  if (end) return { kind: "end", to: `+${end[1]}` };
  const rep = t.match(/^\+?(\d{8,15})[\s:,-]+([\s\S]+)$/);
  if (rep && rep[2].trim()) return { kind: "reply", to: `+${rep[1]}`, text: rep[2].trim() };
  return null;
}
