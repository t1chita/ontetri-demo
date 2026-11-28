export type Lang = { ka: string; en: string };

export type ChatLine = {
  from: "bot" | "user" | "bot_to_recipient";
  ka: string;
  en: string;
  buttons?: Lang[];
  /** Shown as a small badge under the bubble, e.g. "placeholder rate". */
  note?: string;
  /** Small caption above the bubble, e.g. "Next time". */
  label?: string;
};

export type ModeText = { demo: string; live: string };

export type IconName =
  | "globe" | "whatsapp" | "chat" | "user" | "receipt"
  | "id" | "card" | "shield" | "exchange" | "flag";

export type Checkpoint = {
  id: number;
  slug: string;
  lane: "front" | "background";
  icon: IconName;
  color: string;
  title: Lang;
  short: Lang;
  chat: ChatLine[];
  popup: {
    whatHappens: string;
    partner: ModeText;
    alternatives: string[];
    risks: string[];
    unverified?: string[];
  };
};

export type Mode = "demo" | "live";
