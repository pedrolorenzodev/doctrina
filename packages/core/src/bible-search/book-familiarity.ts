import { bibleBooks } from "@doctrina/core/bible-books";

const oftenQuoted = new Set(["Gen", "Exod", "Ps", "Prov", "Isa"]);

const familiarity = new Map(
  bibleBooks.map((book) => [book.id, book.section === "new" ? 1 : oftenQuoted.has(book.id) ? 0.6 : 0]),
);

export function bookFamiliarity(book: string): number {
  return familiarity.get(book) ?? 0;
}
