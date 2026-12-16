import { bibleBooks } from "@doctrina/core/bible-books";

export type NameLanguage = "es" | "en";

export type BookId = string;

type Extra = { en?: string[]; es?: string[] };

const extraNames: Record<BookId, Extra> = {
  Gen: { en: ["Ge", "Gen", "Gn"], es: ["Gn", "Gén"] },
  Exod: { en: ["Ex", "Exo", "Exod"], es: ["Ex", "Éx", "Éxod"] },
  Lev: { en: ["Lev", "Lv"], es: ["Lv", "Lev"] },
  Num: { en: ["Nu", "Num", "Nm"], es: ["Nm", "Núm"] },
  Deut: { en: ["Deu", "Deut", "Dt"], es: ["Dt", "Deut"] },
  Josh: { en: ["Jos", "Josh"], es: ["Jos"] },
  Judg: { en: ["Judg", "Jdg", "Jgs"], es: ["Jue", "Jc"] },
  Ruth: { en: ["Ru", "Rt"], es: ["Rt"] },
  "1Sam": { en: ["I Sa", "I Sam", "1 Sa", "1 Sam", "1 Sm"], es: ["1 S", "1 Sam", "1 Sm"] },
  "2Sam": { en: ["II Sa", "II Sam", "2 Sa", "2 Sam", "2 Sm"], es: ["2 S", "2 Sam", "2 Sm"] },
  "1Kgs": { en: ["I Ki", "I Kin", "1 Ki", "1 Kin", "1 Kgs", "1 Kg"], es: ["1 R", "1 Re", "1 Rey"] },
  "2Kgs": { en: ["II Ki", "II Kin", "2 Ki", "2 Kin", "2 Kgs", "2 Kg"], es: ["2 R", "2 Re", "2 Rey"] },
  "1Chr": { en: ["I Ch", "I Chr", "1 Ch", "1 Chr", "1 Chron"], es: ["1 Cr", "1 Cró"] },
  "2Chr": { en: ["II Ch", "II Chr", "2 Ch", "2 Chr", "2 Chron"], es: ["2 Cr", "2 Cró"] },
  Ezra: { en: ["Ezr"], es: ["Esd"] },
  Neh: { en: ["Ne", "Neh"], es: ["Neh", "Ne"] },
  Esth: { en: ["Est", "Esth"], es: ["Est"] },
  Job: { en: ["Jo", "Jb"], es: ["Job"] },
  Ps: { en: ["Ps", "Psa", "Psalms", "Pss"], es: ["Sal", "Salmos"] },
  Prov: { en: ["Pr", "Pro", "Prov", "Prv"], es: ["Pr", "Prov", "Pro"] },
  Eccl: { en: ["Ec", "Ecc", "Eccl", "Eccles", "Qoh"], es: ["Ecl", "Ec"] },
  Song: {
    en: ["SS", "Song", "Song of Songs", "Song of Solomon", "Sg", "Cant", "Can"],
    es: ["Cnt", "Cantar de los Cantares", "Cantar de Cantares", "Cant"],
  },
  Isa: { en: ["Is", "Isa"], es: ["Is"] },
  Jer: { en: ["Jer", "Jere", "Je"], es: ["Jr", "Jer"] },
  Lam: { en: ["La", "Lam"], es: ["Lm", "Lam"] },
  Ezek: { en: ["Ez", "Eze", "Ezk"], es: ["Ez", "Ezeq"] },
  Dan: { en: ["Da", "Dan", "Dn"], es: ["Dn", "Dan"] },
  Hos: { en: ["Ho", "Hos"], es: ["Os"] },
  Joel: { en: ["Joe", "Jl"], es: ["Jl"] },
  Amos: { en: ["Am", "Amo"], es: ["Am"] },
  Obad: { en: ["Ob", "Oba"], es: ["Abd"] },
  Jonah: { en: ["Jon", "Jona"], es: ["Jon"] },
  Mic: { en: ["Mi", "Mic", "Mica"], es: ["Miq", "Mi"] },
  Nah: { en: ["Na", "Nah"], es: ["Nah", "Na"] },
  Hab: { en: ["Hab", "Hb"], es: ["Hab"] },
  Zeph: { en: ["Zep", "Zph", "Zeph"], es: ["Sof"] },
  Hag: { en: ["Hag", "Hg"], es: ["Ag"] },
  Zech: { en: ["Zch", "Zech", "Zec"], es: ["Zac", "Za"] },
  Mal: { en: ["Mal", "Ml"], es: ["Mal"] },
  Matt: { en: ["Mat", "Matt", "Mt"], es: ["Mt", "Mat"] },
  Mark: { en: ["Mar", "Mark", "Mk"], es: ["Mr", "Mc", "Mar"] },
  Luke: { en: ["Lu", "Luk", "Lk"], es: ["Lc", "Luc"] },
  John: { en: ["Jn"], es: ["Jn"] },
  Acts: { en: ["Ac", "Act"], es: ["Hch", "Hech"] },
  Rom: { en: ["Ro", "Rom", "Roma", "Rm"], es: ["Ro", "Rom"] },
  "1Cor": { en: ["I Co", "I Cor", "1 Co", "1 Cor"], es: ["1 Co", "1 Cor"] },
  "2Cor": { en: ["II Co", "II Cor", "2 Co", "2 Cor"], es: ["2 Co", "2 Cor"] },
  Gal: { en: ["Ga", "Gal"], es: ["Gl", "Gál"] },
  Eph: { en: ["Ep", "Eph"], es: ["Ef", "Efes"] },
  Phil: { en: ["Phil", "Phili", "Php"], es: ["Flp", "Fil"] },
  Col: { en: ["Col"], es: ["Col"] },
  "1Thess": { en: ["I Th", "I The", "1 Th", "1 The", "I Thess", "1 Thess", "1 Thes"], es: ["1 Ts", "1 Tes"] },
  "2Thess": { en: ["II Th", "II The", "2 Th", "2 The", "II Thess", "2 Thess", "2 Thes"], es: ["2 Ts", "2 Tes"] },
  "1Tim": { en: ["I Ti", "I Tim", "1 Ti", "1 Tim", "1 Tm"], es: ["1 Ti", "1 Tim"] },
  "2Tim": { en: ["II Ti", "II Tim", "2 Ti", "2 Tim", "2 Tm"], es: ["2 Ti", "2 Tim"] },
  Titus: { en: ["Ti", "Tit"], es: ["Tit", "Ti"] },
  Phlm: { en: ["Phm", "Phile", "Philem"], es: ["Flm", "Filem"] },
  Heb: { en: ["He", "Heb"], es: ["Heb"] },
  Jas: { en: ["Jam", "Jas", "Ja"], es: ["Stg", "Sant", "Stgo", "St"] },
  "1Pet": { en: ["I Pe", "I Pet", "1 Pe", "1 Pet", "1 Pt"], es: ["1 P", "1 Pe"] },
  "2Pet": { en: ["II Pe", "II Pet", "2 Pe", "2 Pet", "2 Pt"], es: ["2 P", "2 Pe"] },
  "1John": { en: ["I Jo", "I Joh", "1 Jo", "1 Joh", "I John", "1 Jn"], es: ["1 Jn"] },
  "2John": { en: ["II Jo", "II Joh", "2 Jo", "2 Joh", "II John", "2 Jn"], es: ["2 Jn"] },
  "3John": { en: ["III Jo", "III Joh", "3 Jo", "3 Joh", "III John", "3 Jn"], es: ["3 Jn"] },
  Jude: { en: ["Jud", "Jude"], es: ["Jud", "Jds"] },
  Rev: { en: ["Re", "Rev", "Rv", "Apoc", "Ap"], es: ["Ap", "Apoc"] },
  Tob: { en: ["Tob", "Tb"], es: ["Tob"] },
  Jdt: { en: ["Jdt", "Jth"], es: ["Jdt"] },
  Wis: { en: ["Wis", "Ws"], es: ["Sab"] },
  Sir: { en: ["Sir", "Ecclus"], es: ["Eclo", "Sir", "Si"] },
  Bar: { en: ["Bar", "Ba"], es: ["Bar", "Ba"] },
  "1Macc": { en: ["1 Macc", "1 Mc", "1 Ma"], es: ["1 Mac"] },
  "2Macc": { en: ["2 Macc", "2 Mc", "2 Ma"], es: ["2 Mac"] },
};

const spanishOrdinals: [string, string][] = [
  ["primera", "1"],
  ["primero", "1"],
  ["segunda", "2"],
  ["segundo", "2"],
  ["tercera", "3"],
  ["tercero", "3"],
];

const romanOrdinals: [string, string][] = [
  ["iii", "3"],
  ["ii", "2"],
  ["i", "1"],
];

export function ordinalsToDigits(lowerText: string): string {
  let text = lowerText;
  for (const [word, digit] of spanishOrdinals) {
    text = text.replace(new RegExp(`^${word}\\s+(?:carta\\s+)?(?:de\\s+)?`), `${digit} `);
  }
  for (const [roman, digit] of romanOrdinals) {
    text = text.replace(new RegExp(`^${roman}\\s+(?=\\p{L})`, "u"), `${digit} `);
  }
  return text;
}

export function nameKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export type NameEntry = { id: BookId; language: NameLanguage | "both" };

const entries = new Map<string, NameEntry>();

function add(text: string, id: BookId, language: NameLanguage) {
  const key = nameKey(ordinalsToDigits(text.toLowerCase()));
  if (!key) return;
  const current = entries.get(key);
  if (!current || current.id === id) {
    entries.set(key, { id, language: current && current.language !== language ? "both" : language });
    return;
  }
  throw new Error(`name ${text} belongs to ${current.id} and ${id}`);
}

for (const book of bibleBooks) {
  const extra = extraNames[book.id] ?? {};
  for (const language of ["es", "en"] as const) {
    add(book.names[language], book.id, language);
    for (const name of extra[language] ?? []) add(name, book.id, language);
  }
}

export function lookupBookName(key: string): NameEntry | undefined {
  return entries.get(key);
}

export function bookNameEntries(): [string, NameEntry][] {
  return [...entries.entries()];
}
