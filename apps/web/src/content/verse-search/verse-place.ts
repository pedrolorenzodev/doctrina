import { getBibleBook } from "@doctrina/core/bible-books";
import { bibleChapterHref } from "@doctrina/core/bible-routes";
import type { Locale } from "@doctrina/core/locale";
import { verseSearchText } from "@/content/ui-text/verse-search";

export type VersePlace = { edition: string; book: string; chapter: number; verse: number };

const placePattern = /^([^:]+):([^.:]+)\.(\d+)\.(\d+)$/;

export function verseId({ edition, book, chapter, verse }: VersePlace): string {
  return `${edition}:${book}.${chapter}.${verse}`;
}

export function placeOfVerseId(id: string): VersePlace | null {
  const [, edition, book, chapter, verse] = placePattern.exec(id) ?? [];
  if (!edition || !book || !chapter || !verse) return null;
  return { edition, book, chapter: Number(chapter), verse: Number(verse) };
}

const prologue = "0";

export function printedPlace(rawKey: string, label?: string): string {
  const [, chapter = "", verse = ""] = rawKey.split(".");
  const number = label ?? verse;
  if (chapter === prologue) return prologue;
  return number === "" ? chapter : `${chapter}:${number}`;
}

const bookName = (locale: Locale, book: string) => getBibleBook(book)?.names[locale] ?? book;

export function verseReference(locale: Locale, book: string, printed: string): string {
  if (printed === prologue) return `${bookName(locale, book)}, ${verseSearchText[locale].prologue}`;
  return `${bookName(locale, book)}\u00a0${printed}`;
}

export function printedPlaceOf(locale: Locale, book: string, reference: string): string {
  if (reference === verseReference(locale, book, prologue)) return prologue;
  return reference.slice(bookName(locale, book).length + 1);
}

export function readerVerseHref(locale: Locale, place: Omit<VersePlace, "edition">): string | null {
  const book = getBibleBook(place.book);
  return book ? `${bibleChapterHref(locale, book, place.chapter)}#v-${place.verse}` : null;
}
