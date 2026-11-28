// Site-wide settings. Everything marked PLACEHOLDER must be replaced before a real launch.

/** PLACEHOLDER: WhatsApp test number for the hackathon bot, digits only, e.g. "15551234567". Empty = wa.me opens a contact picker. */
export const DEMO_WHATSAPP_NUMBER = "";

/** PLACEHOLDER: verified business number for launch. */
export const LIVE_WHATSAPP_NUMBER = "";

/** PLACEHOLDER: example rate for illustration only. Real rate comes from the partner's quote API. */
export const DEMO_RATE_GEL_PER_EUR = 3.1;

export const PREFILLED_MESSAGE = "გამარჯობა, მინდა ფულის გაგზავნა საქართველოში";

export function waLink(number: string, text = PREFILLED_MESSAGE): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
