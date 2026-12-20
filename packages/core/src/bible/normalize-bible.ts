import { bibleBooks } from "@doctrina/core/bible-books";

export const bibleVersification: Record<string, string> = {
  rv1909: "hebrew-chapters-kjv-verses",
  kjv: "kjv",
  bsb: "kjv",
  "web-c": "web",
  dra: "vulgate",
};

const bookAliases: Record<string, Record<string, string>> = {
  "web-c": { EsthGr: "Esth", DanGr: "Dan" },
};

export type BibleRow = {
  translationId: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  key: string;
  position: number;
  label?: string;
};

export type DisplayOverride = { chapter?: number; label?: string };

const knownBooks = new Set(bibleBooks.map((book) => book.id));
const chapterNumber = /^\d+$/;
const verseLabel = /^(\d+)([a-z]{0,2})$/;
const firstLetteredId = 1000;

export function normalizeBibleFile(
  translationId: string,
  raw: Record<string, string>,
  display: Record<string, DisplayOverride> = {},
): { rows: BibleRow[]; errors: string[]; unsupported: string[] } {
  const aliases = bookAliases[translationId] ?? {};
  const rows = new Map<string, BibleRow>();
  const errors: string[] = [];
  const unsupported: string[] = [];
  const nextLettered = new Map<string, number>();
  const plainNumbers = new Set<string>();
  for (const [key] of Object.entries(raw)) {
    const [rawBook = "", chapterPart = "", versePart = ""] = key.split(".");
    const chapter = display[key]?.chapter ?? Number(chapterPart);
    if (/^\d+$/.test(versePart) && chapter === Number(chapterPart)) {
      plainNumbers.add(`${aliases[rawBook] ?? rawBook}.${chapter}.${versePart}`);
    }
  }
  let position = 0;
  for (const [key, text] of Object.entries(raw)) {
    const [rawBook = "", chapterPart = "", versePart = ""] = key.split(".");
    const parsed = verseLabel.exec(versePart);
    const override = display[key];
    const chapter = override?.chapter ?? Number(chapterPart);
    if (!chapterNumber.test(chapterPart) || !parsed || chapter < 1) {
      unsupported.push(key);
      continue;
    }
    const book = aliases[rawBook] ?? rawBook;
    if (!knownBooks.has(book)) {
      errors.push(`${translationId}: unknown book ${rawBook} in ${key}`);
      continue;
    }
    const plain = !parsed[2] && chapter === Number(chapterPart);
    let verse = Number(parsed[1]);
    const freeNumber =
      chapter === Number(chapterPart) &&
      !plainNumbers.has(`${book}.${chapter}.${verse}`) &&
      !rows.has(`${book}.${chapter}.${verse}`);
    if (!plain && !freeNumber) {
      const slot = `${book}.${chapter}`;
      verse = nextLettered.get(slot) ?? firstLetteredId;
      nextLettered.set(slot, verse + 1);
    }
    const label = override?.label ?? (plain ? undefined : versePart);
    const id = `${book}.${chapter}.${verse}`;
    if (rows.has(id)) errors.push(`${translationId}: duplicate ${id}`);
    rows.set(id, {
      translationId,
      book,
      chapter,
      verse,
      text,
      key,
      position: position++,
      ...(label !== undefined ? { label } : {}),
    });
  }
  return { rows: [...rows.values()], errors, unsupported };
}
