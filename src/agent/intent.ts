import { z } from "zod";

/** What the AI (or the rule parser) extracts from one chat message. */
export const IntentSchema = z.object({
  intent: z.enum([
    "send_money", // wants to send (may include amount / recipient / currency)
    "repeat_last", // "same as last time", "იგივე"
    "confirm", // yes / ok / tapped Confirm
    "cancel", // no / stop / change
    "choose_currency", // answered lari or euro
    "give_recipient_phone", // gave the recipient's phone number
    "received", // recipient says the money arrived
    "status", // where is my money?
    "ask_fees",
    "ask_limits",
    "ask_timing",
    "help", // how does it work, fees, human please
    "greeting",
    "other",
  ]),
  amount_eur: z.number().nullable(),
  amount_gel: z.number().nullable(), // "1600 ლარი": the recipient should get exactly this many lari
  recipient_name: z.string().nullable(),
  recipient_phone: z.string().nullable(),
  payout_currency: z.enum(["GEL", "EUR"]).nullable(),
  destination_country: z.string().nullable(), // ISO code, e.g. "GE"
});

export type Intent = z.infer<typeof IntentSchema>;

export interface AgentContext {
  step: string;
  knownRecipients: { name: string; phone: string }[];
  lastTransfer?: { amountEur: number; recipientName: string; currency: "GEL" | "EUR" };
  recentChat: { role: "user" | "assistant"; text: string }[];
}

export const emptyIntent = (intent: Intent["intent"]): Intent => ({
  intent,
  amount_eur: null,
  amount_gel: null,
  recipient_name: null,
  recipient_phone: null,
  payout_currency: null,
  destination_country: null,
});
