export interface Button {
  id: string; // sent back as the user's reply when tapped
  title: string; // max 20 characters on WhatsApp
}

export interface OutMessage {
  to: string;
  text: string;
  /** Recipient update: outside the customer-service window, queue details and send an approved utility template. */
  recipientNotification?: boolean;
  buttons?: Button[]; // max 3 on WhatsApp
  link?: { url: string; label: string };
  /** A WhatsApp list menu: one button that opens up to 10 choices, each with an optional description. */
  list?: ListMenu;
  /** A customer photo passed on to the operator by its WhatsApp media id; `text` becomes the caption. */
  image?: { mediaId: string };
  /** A customer voice note passed on to the operator by its WhatsApp media id (WhatsApp audio has no caption). */
  audio?: { mediaId: string };
  /** Sent to (or typed by) the operator's own WhatsApp about a customer's chat: kept out of that number's own chat in the inbox. */
  operatorNotice?: boolean;
}

export interface ListRow {
  id: string; // sent back as the user's reply when picked
  title: string; // max 24 characters on WhatsApp
  description?: string; // max 72 characters
}

export interface ListMenu {
  button: string; // label of the button that opens the list, max 20 characters
  rows: ListRow[]; // max 10 on WhatsApp
}

export interface ChatLine extends OutMessage {
  id: number;
  at: string;
  direction: "in" | "out";
}
