export interface Button {
  id: string; // sent back as the user's reply when tapped
  title: string; // max 20 characters on WhatsApp
}

export interface OutMessage {
  to: string;
  text: string;
  buttons?: Button[]; // max 3 on WhatsApp
  link?: { url: string; label: string };
}

export interface ChatLine extends OutMessage {
  id: number;
  at: string;
  direction: "in" | "out";
}
