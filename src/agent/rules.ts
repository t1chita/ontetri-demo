import { AgentContext, Intent, emptyIntent } from "./intent.js";

/**
 * Offline fallback parser. Handles Georgian, English and Georgian typed in Latin letters
 * well enough for the demo. The Claude agent (claude.ts) is used when an API key is set.
 */
const has = (t: string, words: string[]) => words.some((w) => t.includes(w));

const YES = ["კი", "დიახ", "ჰო", "კარგი", "ვადასტურებ", "დადასტურება", "yes", "ok", "okay", "confirm", "ki", "diax", "ho", "da"];
const NO = ["არა", "გაუქმება", "გააუქმე", "no", "cancel", "stop", "ara", "gaauqme"];
const REPEAT = ["იგივე", "ისევ", "როგორც წინა", "წინასავით", "same", "again", "igive", "isev", "last time"];
const GEL = ["ლარ", "₾", "gel", "lari"];
const EUR_PAYOUT = ["ევროში", "ევროდ", "in euro", "as euro", "evroshi", "evrod"];
const RECEIVED = ["მივიღე", "მომივიდა", "ჩამერიცხა", "received", "got it", "mivige", "momivida"];
const STATUS = ["სად არის", "სადაა", "სად არი", "როდის მივა", "როდის მიიღებს", "როდის ჩაერიცხება", "ჯერ არ მისულა", "სტატუს", "status", "where is", "when will", "sad aris", "sadaa", "rodis miva", "rodis miigebs"];
const HELP = ["როგორ", "საკომისიო", "რამდენი ღირს", "ოპერატორ", "help", "fee", "how", "human", "operator", "rogor"];
const GREET = ["გამარჯობა", "სალამი", "hello", "hi", "gamarjoba", "salami", "privet"];
// Greetings are never recipient names: Georgian, Russian (in Georgian, Cyrillic and Latin letters), English.
export const GREETING_WORDS = [
  "გამარჯობა", "გაგიმარჯოს", "გაუმარჯოს", "სალამი", "ზდრასტი", "ზდრასტე", "ზდრავსტვუიტე", "პრივეტ", "პრივიეტ", "ჰაი", "ჰელოუ",
  "привет", "здравствуйте", "здрасте", "здрасти", "hi", "hello", "hey", "gamarjoba", "gagimarjos", "salami", "privet", "zdrasti", "zdravstvuite",
];
export const isGreetingWord = (w: string) => GREETING_WORDS.includes(w.trim().toLowerCase().replace(/[!,.?]+$/, ""));
// "send (to)" verbs that come right before the recipient: "გაუგზავნე დედას 150".
const SEND_VERBS = ["გაუგზავნე", "გავუგზავნო", "გავუგზავნი", "გაუგზავნო", "გადაურიცხე", "გადავურიცხო", "ჩაურიცხე", "ჩავურიცხო", "ჩავურიცხავ", "gaugzavne", "gavugzavno", "gavugzavni", "gadauricxe", "chauricxe", "chavuricxo"];
const GEORGIA = ["georgia", "საქართველო", "sakartvelo", "грузия"];

export function parseWithRules(raw: string, ctx: AgentContext): Intent {
  // Georgian number words become digits first: "სამასი ანასთვის" -> "300 ანასთვის".
  raw = numberWordsToDigits(raw);
  const t = raw.trim().toLowerCase();

  // Button ids come back verbatim.
  if (t === "btn_confirm") return emptyIntent("confirm");
  if (t === "btn_cancel") return emptyIntent("cancel");
  if (t === "btn_gel") return { ...emptyIntent("choose_currency"), payout_currency: "GEL" };
  if (t === "btn_eur") return { ...emptyIntent("choose_currency"), payout_currency: "EUR" };
  if (t === "btn_received") return emptyIntent("received");
  if (t === "btn_repeat") return emptyIntent("repeat_last");

  // Service questions never contribute amounts/names to a transfer draft.
  if (/საკომისიო|რამდენი ღირს|\bfees?\b|commission|sakomisio/i.test(t)) return emptyIntent("ask_fees");
  if (/ლიმიტ|მინიმუმ|მაქსიმუმ|მინიმალურ|მაქსიმალურ|\blimits?\b|minimum|maximum/i.test(t)) return emptyIntent("ask_limits");
  if (/რამდენ ხანში|რამდენი დრო|რამდენ დროს|რამდენი ხანი|რამდენ ხანს|how long|duration|timing/i.test(t)) return emptyIntent("ask_timing");
  const out = emptyIntent("other");

  // Phone numbers: +995 5xx xxx xxx or 5xx xxx xxx
  const phoneRe = /(\+?995[\s-]?)?5\d{2}(?:[\s-]?\d){6}/;
  const phone = raw.match(phoneRe);
  if (phone) out.recipient_phone = `+995${phone[0].replace(/\D/g, "").replace(/^995/, "")}`;

  // Destination country, e.g. "59 - Georgia" from Ria's own menu, or "Georgia".
  if (has(t, GEORGIA)) out.destination_country = "GE";

  // Amount: first number that isn't part of a phone number or a "59 - Georgia" style menu pick.
  const withoutPhone = phone ? raw.replace(phoneRe, " ") : raw;
  const amountMatch = withoutPhone
    .replace(/\b\d+\s*-\s*[a-zA-Zა-ჰ]+/g, " ")
    .match(/(\d{1,7}(?:[.,]\d{1,2})?)\s*(€|eur|euro|ევრო|evro)?/i);
  // A number with a lari word is the exact amount the recipient should get: "1600 ლარი", "₾500", "300 lari".
  const gelMatch =
    withoutPhone.match(/(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:₾|ლარ[ა-ჰ]*|gel\b|lari\w*|лар[а-я]*)/i) ||
    withoutPhone.match(/₾\s*(\d{1,7}(?:[.,]\d{1,2})?)/);
  if (gelMatch) {
    const n = Number(gelMatch[1].replace(",", "."));
    if (n >= 1 && n <= 10_000_000) {
      out.amount_gel = n;
      out.payout_currency = "GEL";
    }
  }
  if (amountMatch && !out.amount_gel) {
    const n = Number(amountMatch[1].replace(",", "."));
    // Any positive amount is passed on; conversation.ts enforces the transfer limits.
    if (n >= 1 && n <= 1_000_000) out.amount_eur = n;
  }

  // Recipient: a known name mentioned anywhere (also Georgian case endings like ანას, ნინოს).
  for (const r of ctx.knownRecipients) {
    const stem = r.name.toLowerCase().slice(0, Math.max(3, r.name.length - 1));
    if (t.includes(stem)) out.recipient_name = r.name;
  }
  if (!out.recipient_name) {
    // "300 to Ana", "300 ანას", "300 for Nino"
    // "300 to Ana", "300 ანას", "300 for Nino", "300 ანას +995...", "გაუგზავნე დედას 150"
    const rest = withoutPhone.trim();
    const patterns = [
      /(?:to|for|для)\s+([A-Za-zა-ჰ]{2,})/i,
      /\d\s*(?:€|₾|ევრო|ლარ[ა-ჰ]*|euro|eur|evro|lari)?\s+((?:[ა-ჰ]{2,}\s+)?[ა-ჰ]{3,})\s*$/i,
      /\d\s*(?:€|₾|ევრო|ლარ[ა-ჰ]*|euro|eur|evro|lari)?\s+((?:[a-z]{2,}\s+)?[a-z]{3,})\s*$/i,
      new RegExp(`(?:^|\\s)(?:${SEND_VERBS.join("|")})\\s+([ა-ჰ]{3,}|[a-z]{3,})`, "i"),
      // Name first, then the amount: "გოჩა ბაინდურაძეს 300 ევრო".
      /^((?:[ა-ჰ]{2,}\s+)?[ა-ჰ]{2,}(?:სთვის|ს))\s+\d/,
      // Name right before the verb, with a case ending: "გოჩას ჩავურიცხო 1600 ლარი".
      new RegExp(`([ა-ჰ]{2,}(?:სთვის|ს))\\s+(?:${SEND_VERBS.join("|")})(?:\\s|$)`),
    ];
    // Whole-word check for yes/no (so "ninos" isn't rejected for containing "no"); prefix check for currency/country words.
    const notAName = (w: string) =>
      [...YES, ...NO].includes(w) || isGreetingWord(w) || [...GEL, ...GEORGIA, "euro", "ევრო", "evro"].some((x) => w.startsWith(x));
    // First pattern that yields a real name wins; a rejected match ("1600 ლარი") falls through to the next pattern.
    for (const re of patterns) {
      const m = rest.match(re);
      if (m && !m[1].toLowerCase().split(/\s+/).some(notAName)) {
        out.recipient_name = fullName(m[1]);
        break;
      }
    }
    // A bare reply to "who are you sending to?": "გოჩა ბაინდურაძე".
    const bare = rest.match(/^([ა-ჰ]{2,}|[a-z]{2,})(\s+([ა-ჰ]{2,}|[a-z]{2,}))?$/i);
    if (!out.recipient_name && ctx.step === "need_recipient" && bare && !rest.toLowerCase().split(/\s+/).some(notAName)) {
      out.recipient_name = fullName(rest);
    }
  }

  if (has(t, EUR_PAYOUT)) out.payout_currency = "EUR";
  else if (has(t, GEL)) out.payout_currency = "GEL";

  if (has(t, RECEIVED)) return { ...out, intent: "received" };
  if (has(t, REPEAT)) return { ...out, intent: "repeat_last" };
  if (has(t, STATUS)) return { ...out, intent: "status" };

  const words = t.split(/[\s,.!?]+/);
  const isYes = words.some((w) => YES.includes(w));
  const isNo = words.some((w) => NO.includes(w));
  if (isNo && !out.amount_eur && !out.amount_gel) return { ...out, intent: "cancel" };
  if (isYes && !out.amount_eur && ctx.step === "awaiting_confirm") return { ...out, intent: "confirm" };

  if (out.amount_eur || out.amount_gel || out.recipient_name) return { ...out, intent: "send_money" };
  if (out.recipient_phone) return { ...out, intent: "give_recipient_phone" };
  if (out.payout_currency) return { ...out, intent: "choose_currency" };
  if (out.destination_country) return { ...out, intent: "send_money" };
  if (has(t, HELP)) return { ...out, intent: "help" };
  if (has(t, GREET)) return { ...out, intent: "greeting" };
  if (isYes) return { ...out, intent: "confirm" };
  return out;
}

/** Georgian dative/benefactive endings: ანას -> ანა, ანასთვის -> ანა, anas -> ana */
function stripCase(w: string): string {
  if (/^[ა-ჰ]+$/.test(w)) {
    const stem = w.replace(/(ისთვის|სთვის)$/, "").replace(/ს$/, "");
    // Georgian nominatives never end in a consonant: ჩიტაშვილს -> ჩიტაშვილი, დავითს -> დავითი, ბაინდურაძისთვის -> ბაინდურაძე.
    if (/[აეიოუ]$/.test(stem) || stem === w) return stem;
    return stem.endsWith("ძ") ? stem + "ე" : stem + "ი";
  }
  return w.replace(/(istvis|stvis)$/i, "").replace(/s$/i, "");
}

/** "გოჩა ბაინდურაძეს" -> "გოჩა ბაინდურაძე": only the last word carries the case ending. */
function fullName(raw: string): string {
  const words = raw.trim().split(/\s+/);
  words[words.length - 1] = stripCase(words[words.length - 1]);
  return words.map(capitalize).join(" ");
}

/** Only Latin names get a capital letter; Georgian script has no capitals in everyday writing. */
const capitalize = (s: string) => (/^[a-z]/i.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// ---------- Georgian number words ----------
// Hundreds lose their final "ი" before another number: "ორას ორმოცდაათი" = 250.
const HUNDREDS: Record<string, number> = {
  ასი: 100, ორასი: 200, სამასი: 300, ოთხასი: 400, ხუთასი: 500, ექვსასი: 600, შვიდასი: 700, რვაასი: 800, ცხრაასი: 900,
  asi: 100, orasi: 200, samasi: 300, otxasi: 400, otkhasi: 400, xutasi: 500, khutasi: 500, eqvsasi: 600, ekvsasi: 600,
  shvidasi: 700, rvaasi: 800, cxraasi: 900, tskhraasi: 900,
};
const TENS: Record<string, number> = {
  ათი: 10, თხუთმეტი: 15, ოცი: 20, ოცდაათი: 30, ორმოცი: 40, ორმოცდაათი: 50, სამოცი: 60, სამოცდაათი: 70, ოთხმოცი: 80, ოთხმოცდაათი: 90,
  ati: 10, txutmeti: 15, oci: 20, ocdaati: 30, ormoci: 40, ormocdaati: 50, samoci: 60, samocdaati: 70, otxmoci: 80, otxmocdaati: 90,
};
const THOUSAND = new Set(["ათასი", "ათას", "atasi", "atas"]);
// Small numbers only count as a multiplier right before "ასი": "სამი ასი" / "sami asi" = 300.
const UNITS: Record<string, number> = { ორი: 2, სამი: 3, ოთხი: 4, ხუთი: 5, ori: 2, sami: 3, otxi: 4, xuti: 5 };

// Every number from 10 to 99, with or without a case ending: "სამოცდაათი", "სამოცდაათ ევროს", "ოთხმოცდათხუთმეტი".
const SCORES: Record<string, number> = { ოც: 20, ორმოც: 40, სამოც: 60, ოთხმოც: 80 };
const UNDER_20: Record<string, number> = {
  ერთ: 1, ორ: 2, სამ: 3, ოთხ: 4, ხუთ: 5, ექვს: 6, შვიდ: 7, რვა: 8, ცხრა: 9, ათ: 10, თერთმეტ: 11, თორმეტ: 12, ცამეტ: 13,
  თოთხმეტ: 14, თხუთმეტ: 15, თექვსმეტ: 16, ჩვიდმეტ: 17, თვრამეტ: 18, ცხრამეტ: 19,
};
const UNDER_20_RE = Object.keys(UNDER_20).sort((a, b) => b.length - a.length).join("|");
const TENS_RE = new RegExp(`^(?:(ორმოც|სამოც|ოთხმოც|ოც)(?:და(${UNDER_20_RE}))?|(${UNDER_20_RE}))(?:ი|ს|ის)?$`);
/** Speech-to-text sometimes splits the word: "სამოცდა ათი". */
const SPLIT_TENS_RE = new RegExp(`(^|\\s)(ორმოც|სამოც|ოთხმოც|ოც)და\\s+(?=(?:${UNDER_20_RE})(?:ი|ს|ის)?(?:[\\s.,!?;:]|$))`, "g");
const TRAILING_PUNCT = /[.,!?;:…]+$/;

function tensValue(lw: string): number | null {
  const m = TENS_RE.exec(lw);
  if (!m) return null;
  const n = m[1] ? SCORES[m[1]] + (m[2] ? UNDER_20[m[2]] : 0) : UNDER_20[m[3]];
  return n >= 10 ? n : null; // a lone small number word ("ორი კი") is left alone
}

function wordValue(w: string): { kind: "hundreds" | "tens" | "thousand"; n: number } | null {
  const lw = w.toLowerCase().replace(TRAILING_PUNCT, "");
  // English "as" in "same as last time" is not the Georgian Latin number "asi" (100).
  if (lw === "as") return null;
  if (THOUSAND.has(lw)) return { kind: "thousand", n: 1000 };
  const h = HUNDREDS[lw] ?? HUNDREDS[lw + "ი"] ?? HUNDREDS[lw + "i"];
  if (h) return { kind: "hundreds", n: h };
  if (TENS[lw]) return { kind: "tens", n: TENS[lw] };
  const t = tensValue(lw);
  if (t) return { kind: "tens", n: t };
  return null;
}

/** Replaces runs of Georgian number words with digits. Leaves everything else as typed. */
export function numberWordsToDigits(text: string): string {
  const parts = text.replace(SPLIT_TENS_RE, "$1$2და").split(/(\s+)/); // keep the spaces
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const unit = UNITS[parts[i].toLowerCase()];
    const next = parts[i + 2] ? wordValue(parts[i + 2]) : null;
    let total = 0;
    let j = i;
    if (unit && next?.kind === "hundreds" && next.n === 100) {
      total = unit * 100;
      j = i + 4;
    }
    // Then: [hundreds|thousand] [tens], e.g. "ათას ხუთასი", "ორას ორმოცდაათი".
    let lastKind: string | null = total ? "hundreds" : null;
    let punct = "";
    for (;;) {
      const v = parts[j] ? wordValue(parts[j]) : null;
      if (!v) break;
      if (v.kind === "thousand" && lastKind) break;
      if (v.kind === "hundreds" && (lastKind === "hundreds" || lastKind === "tens")) break;
      if (v.kind === "tens" && lastKind === "tens") break;
      total += v.n;
      lastKind = v.kind;
      j += 2;
      // A comma or full stop ends the number: "სამოცდაათი, ანას".
      punct = TRAILING_PUNCT.exec(parts[j - 2])?.[0] ?? "";
      if (punct) break;
    }
    if (total > 0) {
      out.push(String(total) + punct);
      i = j - 2; // loop adds 1 more; j-1 is the space after the last number word
      continue;
    }
    out.push(parts[i]);
  }
  return out.join("");
}
