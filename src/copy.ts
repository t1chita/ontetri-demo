import { Quote, cardTotalCents } from "./domain/fees.js";
import { formatAmount, formatEur, formatGel } from "./domain/money.js";
import { config } from "./config.js";
import { OrderStatus } from "./domain/order.js";
import { dat, erg, first, forName, gen } from "./names.js";

/**
 * All user-facing chat text, in Georgian. Names are declined only through the helpers
 * in names.ts (gen/dat/forName/erg); never hand-write a case ending onto a name.
 * Full name on first mention (the phone question), first name after that (first()).
 */
/** Example hint on its own last line, in WhatsApp italics (the closest WhatsApp has to faded hint text). */
const cardLine = (q: Quote) =>
  config.cardExtraPercent > 0 ? [`• ბარათით: ${formatEur(cardTotalCents(q, config.cardExtraPercent))} (+${config.cardExtraPercent}%)`] : [];
const ex = (example: string) => `\n_მაგ.: ${example}_`;

/** "29.11.2026, 04:10" in Tbilisi time, the same for every server. */
export function tbilisiTime(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tbilisi", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
}

/** Static utility template: no invented amounts, no positional-variable mismatch. Meta approval required. */
export const recipientTemplateBody = "OnTetri-ში თქვენი ფულადი გზავნილის შესახებ ახალი შეტყობინებაა. დეტალების მისაღებად უპასუხეთ ამ შეტყობინებას. ბარათის მონაცემებს ჩატში არასდროს გთხოვთ.";

export const ka = {
  welcome:
    "გამარჯობა! მე OnTetri ვარ — ფულს გაგიგზავნით საქართველოში, რიგის გარეშე.\nმომწერეთ, რამდენს და ვის უგზავნით." +
    ex("300 ევრო გოჩა ბაინდურაძეს"),
  askAmount: "რამდენის გაგზავნა გსურთ?" + ex("300 ევრო ან 900 ლარი"),
  askRecipientPick: "ვის უგზავნით? აირჩიეთ სიიდან ან მომწერეთ ახალი მიმღების სახელი და გვარი.",
  pickRecipientButton: "მიმღების არჩევა",
  pickCurrencyButton: "ვალუტის არჩევა",
  askRecipient: "ვის უგზავნით? მომწერეთ მიმღების სახელი და გვარი." + ex("გოჩა ბაინდურაძე"),
  askRecipientPhone: (name: string, amount?: string) => {
    // Full name in the first sentence, first name after it. Without an amount line, the question is the first mention.
    const later = amount ? first(name) : name;
    return (
      (amount ? `კარგი, ${amount} ${forName(name)}. ` : "") +
      `მომწერეთ ${gen(later)} ტელეფონის ნომერი. ბარათს ან IBAN-ს ${first(name)} თავად დაამატებს — თქვენ არაფერი გჭირდებათ.` +
      ex("599 12 34 56")
    );
  },
  amountTooHigh: () => `ერთ გადარიცხვაზე მაქსიმუმ ${formatEur(Math.round(config.maxTransferEur * 100))} შეგიძლიათ. რამდენი გავაგზავნოთ?` + ex("500 ევრო"),
  gelTooHigh: (gelCents: number, eurCents: number) =>
    `${formatGel(gelCents)} ≈ ${formatEur(eurCents)} — ერთ გადარიცხვაზე ლიმიტი ${formatEur(Math.round(config.maxTransferEur * 100))}-მდეა. რამდენი გავაგზავნოთ?` + ex("900 ლარი"),
  gelTooLow: (gelCents: number, eurCents: number) =>
    `${formatGel(gelCents)} ≈ ${formatEur(eurCents)} — მინიმალური თანხაა ${formatEur(Math.round(config.minTransferEur * 100))}. რამდენი გავაგზავნოთ?` + ex("100 ლარი"),
  amountTooLow: () => `მინიმალური თანხაა ${formatEur(Math.round(config.minTransferEur * 100))}. რამდენი გავაგზავნოთ?` + ex("100 ევრო"),
  askCurrency: (name: string) => `${first(name)} თანხას ლარში მიიღებს თუ ევროში?` + ex("ლარი"),
  onlyGeorgia: "ჯერჯერობით ვგზავნით მხოლოდ საქართველოში.",
  quote: (q: Quote, name: string) => {
    if (q.fixedPayout && q.rate) {
      // Sender asked for an exact lari amount: lead with what the recipient gets.
      return [
        "გადაამოწმეთ:",
        `• ${name} მიიღებს: ${formatGel(q.payoutCents)}`,
        `• კურსი: 1 € = ${q.rate.toFixed(4)} ₾ (ეროვნული ბანკის კურსი, დანამატის გარეშე)`,
        `• თქვენ იხდით: ${formatEur(q.amountCents)} + საკომისიო ${formatEur(q.feeCents)} (${config.feePercent}%)`,
        `• სულ გადასახდელი: ${formatEur(q.totalCents)} (საბანკო გადარიცხვით)`,
        ...cardLine(q),
        `ფასი ფიქსირებულია ${config.quoteTtlMinutes} წუთით.`,
      ].join("\n");
    }
    const lines = [
      "გადაამოწმეთ:",
      `• გზავნით: ${formatEur(q.amountCents)}`,
      `• საკომისიო: ${formatEur(q.feeCents)} (${config.feePercent}%)`,
      `• სულ გადასახდელი: ${formatEur(q.totalCents)} (საბანკო გადარიცხვით)`,
      ...cardLine(q),
    ];
    if (q.payoutCurrency === "GEL" && q.rate) {
      lines.push(`• კურსი: 1 € = ${q.rate.toFixed(4)} ₾ (ეროვნული ბანკის კურსი, დანამატის გარეშე)`);
    }
    lines.push(`• ${name} მიიღებს: ${formatAmount(q.payoutCents, q.payoutCurrency)}`);
    lines.push(`ფასი ფიქსირებულია ${config.quoteTtlMinutes} წუთით.`);
    return lines.join("\n");
  },
  payLink: "გადაიხადეთ დაცულ გვერდზე. ბარათის მონაცემებს ჩატში არასდროს გთხოვთ.",
  payLinkAgain: "აი, ახალი ბმული. თუ კურსი შეიცვალა, გვერდზე განახლებულ ფასს ნახავთ.",
  payLinkReturning: (card: string) => `გადაიხადეთ ერთი შეხებით — შენახული ბარათით ${card}. ბმული მოქმედებს ${config.payLinkTtlMinutes} წუთი.`,
  expired: "ფასის ვადა ამოიწურა. აი, განახლებული ფასი:",
  cancelled: "კარგი, გავაუქმე. როცა მზად იქნებით, მომწერეთ.",
  nothingToRepeat: "ჯერ არცერთი გადარიცხვა არ გაქვთ. მომწერეთ, რამდენს და ვის უგზავნით." + ex("300 ევრო გოჩა ბაინდურაძეს"),
  paidSender: "✓ გადახდა მიღებულია. ფული გზაშია — წუთებში ჩაირიცხება.",
  waitingForDetailsSender: (name: string) =>
    `ფული მზად არის. ველოდებით, რომ ${first(name)} ბარათს დაამატებს — შევახსენეთ.`,
  /** Receipt-style message to the sender when the money reaches the recipient. */
  receipt: (r: {
    name: string;
    masked: string;
    q: Quote;
    cardExtraCents?: number;
    at: Date;
    ref: string;
  }) => {
    const paid = r.q.totalCents + (r.cardExtraCents ?? 0);
    return [
      "🧾 *ქვითარი — ფული ჩაირიცხა*",
      "",
      `${dat(first(r.name))} ჩაერიცხა *${formatAmount(r.q.payoutCents, r.q.payoutCurrency)}*`,
      `ანგარიში: ${r.masked}`,
      "",
      `გაგზავნილი: ${formatEur(r.q.amountCents)}`,
      ...(r.q.payoutCurrency === "GEL" && r.q.rate ? [`კურსი: 1 € = ${r.q.rate.toFixed(4)} ₾`] : []),
      `საკომისიო: ${formatEur(r.q.feeCents)}`,
      ...(r.cardExtraCents ? [`ბარათის საკომისიო: ${formatEur(r.cardExtraCents)}`] : []),
      `სულ გადახდილი: *${formatEur(paid)}*`,
      "",
      `დრო: ${tbilisiTime(r.at)}`,
      `ნომერი: ${r.ref}`,
    ].join("\n");
  },
  paidOutSender: (name: string, amount: string, masked: string) =>
    `${dat(first(name))} ჩაერიცხა ${amount} (${masked}). ველოდებით დადასტურებას.`,
  confirmedSender: (name: string) =>
    `✓ ${erg(first(name))} დაადასტურა: „მივიღე“. გადარიცხვა დასრულებულია.\nშემდეგ ჯერზე უბრალოდ მომწერეთ „იგივე“.`,
  refundedSender: "ბოდიში, გადარიცხვა ვერ შესრულდა. თანხა სრულად დაგიბრუნდებათ 24 საათში.",
  inviteRecipient: (name: string, sender: string) =>
    `გამარჯობა, ${first(name)}! ${sender} ფულს გიგზავნის OnTetri-ით.\nერთხელ დაამატეთ თქვენი ბარათი ან IBAN და თანხა პირდაპირ ჩაგერიცხებათ.`,
  reminderRecipient: (sender: string) =>
    `შეგახსენებთ: ${sender} ფულს გიგზავნის. დაამატეთ ბარათი ან IBAN, რომ ჩაგერიცხოთ.`,
  paidOutRecipient: (amount: string, sender: string, masked: string) =>
    `გადმოგერიცხათ ${amount}. გამგზავნი: ${sender}.\nთანხა უკვე თქვენს ანგარიშზეა (${masked}).`,
  thanksRecipient: "მადლობა! გამგზავნს ვაცნობეთ.",
  recipientHelp: "აქ მიიღებთ შეტყობინებას, როცა ფული ჩაგერიცხებათ. თანხის მიღების შემდეგ დააჭირეთ „მივიღე“.",
  help:
    "OnTetri: ფულს აგზავნით WhatsApp-იდან, იხდით ბარათით დაცულ გვერდზე, ოჯახს კი თანხა წუთებში ერიცხება ბარათზე.\n" +
    `საკომისიო: ${config.feePercent}% (მინ. ${formatEur(Math.round(config.feeMinEur * 100))}) საბანკო გადარიცხვით${config.cardExtraPercent > 0 ? `, ბარათით +${config.cardExtraPercent}%` : ""}. კურსი: ეროვნული ბანკის, დანამატის გარეშე.\n` +
    "ადამიანთან საუბარი გსურთ? დაწერეთ „ოპერატორი“.",
  feesAnswer: () => `საბანკო გადარიცხვით საკომისიოა ${config.feePercent}% (მინიმუმ ${formatEur(Math.round(config.feeMinEur * 100))}).${config.cardExtraPercent > 0 ? ` ბარათით გადახდისას ემატება ${config.cardExtraPercent}% გაგზავნილ თანხაზე.` : ""} ლარში კონვერტაციისთვის ეროვნული ბანკის კურსს ვიყენებთ, დანამატის გარეშე. საბოლოო თანხას დადასტურებამდე ნახავთ.`,
  limitsAnswer: () => `ერთ გადარიცხვაზე შეგიძლიათ გაგზავნოთ ${formatEur(Math.round(config.minTransferEur * 100))}-დან ${formatEur(Math.round(config.maxTransferEur * 100))}-მდე. ლარში მითითებულ თანხას ევროში გადავიანგარიშებთ და იგივე ლიმიტს შევამოწმებთ.`,
  timingAnswer: "გადახდის მიღებისა და მიმღების ბარათის ან IBAN-ის დამატების შემდეგ გზავნილი ჩვეულებრივ წუთებში სრულდება. ზუსტ დროს ვერ დაგპირდებით — ბანკზე და შემოწმებებზეც არის დამოკიდებული. ეს სატესტო სერვისია: ბანკში ჩარიცხვა სიმულირებულია და რეალურ ფულს არ ვაგზავნით. კონკრეტული გზავნილისთვის მომწერეთ „სტატუსი“.",
  receiptAlreadyConfirmed: "ამ გზავნილის მიღება უკვე დადასტურებულია. მადლობა!",
  noPayoutToConfirm: "ჯერ არ ჩანს ჩარიცხული გზავნილი, რომლის მიღებაც დასადასტურებელია. სტატუსისთვის მომწერეთ „სტატუსი“.",
  operator: "ოპერატორს შევატყობინე — მალე მოგწერთ ქართულად. 👤\nსანამ ის გიპასუხებთ, ბოტი აღარ ჩაერევა.\nბოტთან დასაბრუნებლად დაწერეთ „ბოტი“.",
  operatorUnavailable: "ამ წუთას ოპერატორი ვერ უპასუხებს 🙏 მომწერეთ, რა გაინტერესებთ, და ბოტი დაგეხმარებათ.",
  backToBot: "კარგი, ისევ ბოტი ვარ 🤖 მომწერეთ, რამდენს და ვის უგზავნით." + ex("300 ევრო ანას"),
  operatorPrefix: "👤 ოპერატორი: ",
  operatorEnded: "ოპერატორმა საუბარი დაასრულა. ისევ ბოტი ვარ 🤖 — მომწერეთ, თუ რამე დაგჭირდებათ.",
  /** To the operator's own WhatsApp. */
  opNewChat: (phone: string, name: string | undefined, lines: string[]) =>
    [`🔔 ახალი საუბარი: ${name ? `${name} ` : ""}${phone}`, ...(lines.length ? ["ბოლო შეტყობინებები:", ...lines.map((l) => `› ${l}`)] : []), "", `პასუხი: დაიწყეთ ნომრით — „${phone} გამარჯობა…“`, `დასრულება: „/end ${phone}“`].join("\n"),
  opForward: (phone: string, name: string | undefined, text: string) => `💬 ${name ? `${name} ` : ""}${phone}:\n${text}`,
  operatorJoined: "ოპერატორი შემოუერთდა საუბარს. ბოტის პასუხები შეჩერებულია. ბოტთან დაბრუნება: „ბოტი“.",
  opSelf: "საკუთარ ნომერთან ოპერატორის საუბარს ვერ გახსნით. ჩვეულებრივი შეტყობინებები თქვენს პირად გადარიცხვებს ეხება.",
  opUnknown: (phone: string) => `${phone} ჯერ ბოტს არ დაკავშირებია. სთხოვეთ, ჯერ თავად მოგვწეროს.`,
  opUsage: "არსებულ საუბარში შესვლა: „/join +995599123456“. კლიენტს რომ უპასუხოთ, დაიწყეთ მისი ნომრით: „+995599123456 გამარჯობა…“\nდასრულება: „/end +995599123456“",
  opSent: (phone: string) => `✓ გაეგზავნა ${phone}`,
  opEnded: (phone: string) => `✓ ${phone} — საუბარი დასრულდა, ბოტი გააგრძელებს.`,
  opNotInHandoff: (phone: string) => `${phone} ამ წუთას ოპერატორს არ ელოდება — შეტყობინება მაინც გაიგზავნა.`,

  // ---------- Photos ----------
  /** What a payment-error screenshot means, and the next step. Written here, never by the model. */
  imageError: {
    insufficient_funds: ["ბარათზე საკმარისი თანხა არ არის.", "შეავსეთ ბალანსი, ან სცადეთ სხვა ბარათით ან საბანკო გადარიცხვით."],
    card_declined: ["ბანკმა გადახდა უარყო.", "სცადეთ სხვა ბარათით ან საბანკო გადარიცხვით. უარის მიზეზს თქვენი ბანკი გეტყვით."],
    expired_card: ["ბარათს ვადა გაუვიდა.", "გადაიხადეთ სხვა ბარათით ან საბანკო გადარიცხვით."],
    incorrect_details: ["ბარათის მონაცემები არასწორადაა შეყვანილი (ნომერი, ვადა ან უსაფრთხოების კოდი).", "გადახდის გვერდზე თავიდან შეიყვანეთ. ბარათის მონაცემებს ჩატში ნუ მოგვწერთ."],
    authentication_failed: ["ბანკის დადასტურება (3-D Secure) ვერ დასრულდა.", "თავიდან სცადეთ და გადახდა ბანკის აპში ან SMS კოდით დაადასტურეთ."],
    limit_exceeded: ["ბარათის ლიმიტი გადაჭარბებულია.", "გაზარდეთ ლიმიტი ბანკის აპში, ან სცადეთ სხვა ბარათით ან საბანკო გადარიცხვით."],
    link_expired: ["გადახდის ბმულს ვადა გაუვიდა.", "ახალი ბმულისთვის დააჭირეთ „გადახდის ბმული“."],
    technical: ["გადახდა ტექნიკური მიზეზით ვერ შესრულდა.", "რამდენიმე წუთში თავიდან სცადეთ."],
    unknown: ["ეკრანზე გადახდის შეცდომა ჩანს, მაგრამ მიზეზს ზუსტად ვერ ვადგენ.", "თავიდან სცადეთ, ან დაწერეთ „ოპერატორი“ და ადამიანი დაგეხმარებათ."],
  } as Record<string, [string, string]>,
  imagePaymentError: (explain: string, next: string, seen: string | null, canHuman: boolean) =>
    [`სქრინი ვნახე: ${explain}`, ...(seen ? [`ეკრანზე წერია: „${seen}“`] : []), "", next, ...(canHuman ? ["თუ არ გამოვიდა, დაწერეთ „ოპერატორი“."] : [])].join("\n"),
  imageReceipt: (found: string[], statusLine: string) =>
    [`ქვითარზე ვხედავ: ${found.join("; ")}.`, "", "ფოტოს მიხედვით გადახდას ვერ ვადასტურებთ — გადახდას მხოლოდ გადახდის სისტემიდან ვამოწმებთ.", statusLine].join("\n"),
  imageReceiptMatched: (total: string, label: string) => `ჩვენთან ეს გადარიცხვა (${total}): ${label}.`,
  imageReceiptOther: (label: string) => `ამ თანხის გადარიცხვა ჩვენთან ვერ ვიპოვე. თქვენი ბოლო გადარიცხვა: ${label}.`,
  imageReceiptNone: "თქვენი ნომრით გადარიცხვა ჩვენთან ვერ ვიპოვე.",
  imageReceiptNotArrived: "გადახდა ჩვენამდე ჯერ არ მოსულა. თუ თანხა ჩამოგეჭრათ, დაწერეთ „ოპერატორი“ — ქვითარს მას გადავცემთ.",
  imageNameConfirm: (name: string) => `ფოტოზე მიმღების სახელი ასე წავიკითხე: „${name}“.\nსწორია?`,
  imageNameDeclined: "კარგი, ფოტოდან წაკითხულ სახელს არ გამოვიყენებ. მიმღების სახელი და გვარი ტექსტით მომწერეთ.",
  imageIban: (masked: string) =>
    `ფოტოზე IBAN ჩანს: ${masked}.\nუსაფრთხოებისთვის ანგარიშის ნომერს ჩატიდან არ ვიღებთ და არ ვინახავთ — მიმღები მას თავად ამატებს დაცულ გვერდზე, ბმულით, რომელსაც ვუგზავნით.`,
  imageIbanUnclear: "IBAN ფოტოზე მკაფიოდ ვერ წავიკითხე, ამიტომ არ გამოვიყენებ. მიმღები ანგარიშს თავად ამატებს დაცულ გვერდზე, ბმულით, რომელსაც ვუგზავნით.",
  imageCard: "ეს ბარათის ფოტოს ჰგავს. გთხოვთ, წაშალეთ ის ჩატიდან 🙏\nბარათის ფოტოს, ნომერს ან CVV კოდს არასდროს ვითხოვთ და არ ვინახავთ. გადახდა მხოლოდ დაცულ გადახდის გვერდზე ხდება.",
  imageUnclear: "ფოტო მკაფიოდ ვერ წავიკითხე 🙏 გამოაგზავნეთ უფრო მკაფიო სქრინი, რომ ტექსტი მთლიანად ჩანდეს, ან ტექსტით მომწერეთ, რა წერია ეკრანზე.",
  imageUnavailable: (canHuman: boolean) => `ფოტოს წაკითხვა ამ წუთას ვერ ხერხდება 🙏 ტექსტით მომწერეთ, რა წერია ეკრანზე${canHuman ? ", ან დაწერეთ „ოპერატორი“" : ""}.`,
  imageOther: "ფოტო მივიღე, მაგრამ მასზე გადახდის შეცდომა, ქვითარი ან მიმღების მონაცემები ვერ ვნახე. ტექსტით მომწერეთ, რაში დაგეხმაროთ.",
  /** To the operator's own WhatsApp, as the photo's caption. */
  opImage: (phone: string, name: string | undefined, summary: string) => `📷 ${name ? `${name} ` : ""}${phone}:\n${summary}`,
  opCardWithheld: (phone: string) => `📷 ${phone}: კლიენტმა ბარათის ფოტო გამოაგზავნა. უსაფრთხოებისთვის ფოტო არ გადმოგეცათ.`,
  sumError: (explain: string, seen: string | null) => `გადახდის შეცდომის სქრინი. ${explain}${seen ? ` ეკრანზე: „${seen}“` : ""}`,
  sumReceipt: (found: string[], label: string | null) => `გადარიცხვის ქვითარი${found.length ? ` (${found.join("; ")})` : ""}. ფოტოთი გადახდა არ დასტურდება.${label ? ` სისტემაში: ${label}.` : ""}`,
  sumBank: (name: string | null, masked: string | null) => `მიმღების მონაცემები${name ? `, სახელი: ${name}` : ""}${masked ? `, IBAN: ${masked}` : ""}. კლიენტს ჯერ არ დაუდასტურებია.`,
  sumUnread: "ფოტო ავტომატურად ვერ წაიკითხა — ნახეთ თავად.",
  sumOther: "ფოტო (არც შეცდომა, არც ქვითარი, არც მიმღების მონაცემები).",
  sumCaption: (caption: string) => `\nწარწერა: ${caption}`,

  // ---------- Voice notes ----------
  voiceHeard: (heard: string) => `ხმოვანში ასე გავიგე: „${heard}“`,
  voiceUnclear: "ხმოვანი შეტყობინება მკაფიოდ ვერ გავიგე. გთხოვთ, მომწერეთ ტექსტით." + ex("300 ევრო ანას"),
  voiceUnavailable: (canHuman: boolean) => `ხმოვანი შეტყობინების მოსმენა ამ წუთას ვერ ხერხდება. გთხოვთ, მომწერეთ ტექსტით${canHuman ? " ან დაწერეთ „ოპერატორი“" : ""}.`,
  /** A price is never confirmed by voice: a misheard "yes" must not start a payment. */
  voiceConfirmTap: "უსაფრთხოებისთვის გადარიცხვას ხმოვანი შეტყობინებით ვერ დავადასტურებ. გადაამოწმეთ ფასი და დააჭირეთ „დადასტურება“.",
  /** Speech-to-text confuses similar numbers (სამოცდაათი / ოცდაათი), so a spoken amount is confirmed before it is used. */
  voiceAmountCheck: (amount: string) => `ხმოვანში თანხა ასე გავიგე: *${amount}*. სწორია?`,
  voiceAmountType: "კარგი, ეს თანხა არ გამომიყენებია. გთხოვთ, თანხა ციფრებით მომწერეთ." + ex("70 ევრო"),
  voiceLine: (heard: string | null) => (heard ? `[ხმოვანი] ${heard}` : "[ხმოვანი — ვერ გაიშიფრა]"),
  /** To the operator's own WhatsApp; the recording follows as a separate message. */
  opVoice: (phone: string, name: string | undefined, heard: string | null) =>
    `${name ? `${name} ` : ""}${phone} (ხმოვანი):\n${heard ?? "ტექსტად ვერ გაიშიფრა — მოუსმინეთ ჩანაწერს."}`,

  // ---------- Payment failed (told by the payment provider, not a screenshot) ----------
  paymentFailed: (explain: string, next: string, canHuman: boolean) =>
    [`გადახდა ვერ შესრულდა. ${explain}`, next, "", `ხელახლა სცადეთ ამ ბმულით.${canHuman ? " დახმარებისთვის დაწერეთ „ოპერატორი“." : ""}`].join("\n"),
  paymentFailedUnknown: ["მიზეზი ბანკმა არ დააზუსტა.", "სცადეთ სხვა ბარათით ან საბანკო გადარიცხვით."] as [string, string],

  notUnderstood: "ვერ გავიგე. მომწერეთ, რამდენს და ვის უგზავნით." + ex("300 ევრო გოჩა ბაინდურაძეს"),
  status: (label: string) => `თქვენი ბოლო გადარიცხვა: ${label}`,
  noOrders: "ჯერ გადარიცხვა არ გაქვთ.",
};

export const statusKa: Record<OrderStatus, string> = {
  awaiting_payment: "ველოდებით გადახდას",
  paid: "გადახდილია",
  on_chain: "გზაშია",
  exchanged: "გზაშია",
  waiting_for_recipient_details: "ველოდებით მიმღების ბარათს",
  paid_out: "ჩაირიცხა",
  confirmed: "მიმღებმა დაადასტურა ✓",
  cancelled: "გაუქმებულია",
  refunded: "თანხა დაბრუნებულია",
};
