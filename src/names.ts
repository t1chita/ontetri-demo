/**
 * Georgian case forms for recipient names, so chat text reads naturally
 * ("გოჩას ტელეფონის ნომერი", "გოჩასთვის", "გოჩამ დაადასტურა").
 *
 * Only names written in Georgian script are declined. Latin-script names get the
 * ending after a hyphen, the usual way to write it ("Ana-ს", "Ana-სთვის").
 */

const GEORGIAN = /^[ა-ჰ]+$/;
const VOWEL_END = /[აეოუი]$/;

function ending(name: string, georgianForm: (n: string) => string, latinSuffix: string): string {
  const n = name.trim();
  // Multi-word names ("ნინო ბერიძე"): decline the last word only.
  const lastSpace = n.lastIndexOf(" ");
  const head = lastSpace >= 0 ? n.slice(0, lastSpace + 1) : "";
  const last = lastSpace >= 0 ? n.slice(lastSpace + 1) : n;
  if (!GEORGIAN.test(last)) return `${n}-${latinSuffix}`;
  return head + georgianForm(last);
}

// Names whose everyday forms don't follow the -ი rule below.
const IRREGULAR: Record<string, { dat: string; erg: string }> = { გიორგი: { dat: "გიორგის", erg: "გიორგიმ" } };

/** Genitive ("whose"): ანა → ანას, ლევანი → ლევანის, ბაინდურაძე → ბაინდურაძის, დავით → დავითის. */
export const gen = (name: string) =>
  ending(name, (n) => (/[იე]$/.test(n) ? n.slice(0, -1) + "ის" : VOWEL_END.test(n) ? n + "ს" : n + "ის"), "ს");

/** Dative ("to whom"): ანა → ანას, ბაინდურაძე → ბაინდურაძეს, ჩიტაშვილი → ჩიტაშვილს, დავით → დავითს. */
export const dat = (name: string) =>
  ending(name, (n) => IRREGULAR[n]?.dat ?? (n.endsWith("ი") ? n.slice(0, -1) + "ს" : n + "ს"), "ს");

/** Benefactive ("for whom"), built on the genitive: ანასთვის, ბაინდურაძისთვის, დავითისთვის. */
export const forName = (name: string) => `${gen(name)}თვის`;

/** Ergative (subject of a past action): ანა → ანამ, ბაინდურაძე → ბაინდურაძემ, ჩიტაშვილი → ჩიტაშვილმა, დავით → დავითმა. */
export const erg = (name: string) =>
  ending(name, (n) => IRREGULAR[n]?.erg ?? (n.endsWith("ი") ? n.slice(0, -1) + "მა" : VOWEL_END.test(n) ? n + "მ" : n + "მა"), "მ");

/** First word of a full name: "გოჩა ბაინდურაძე" → "გოჩა". Use after the first mention in a message thread. */
export const first = (name: string) => name.trim().split(/\s+/)[0];
