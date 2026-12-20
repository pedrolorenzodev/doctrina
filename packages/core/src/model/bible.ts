import type { Locale } from "@doctrina/core/locale";

export type BibleTranslation = {
  id: string;
  language: Locale;
  name: string;
  licence: string;
  versification: string;
  bookCount: number;
  abbreviation?: string;
  displayName?: string;
};

export type BibleVerse = { verse: number; text: string; red?: [number, number][]; label?: string };

export type ParallelPassage = { label: string; href: string };

export type ChapterStructure = {
  sections: { from: number; title: string; parallels?: ParallelPassage[] }[];
  paragraphs: number[];
};

export type ChapterRef = { book: string; chapter: number };

export type ChapterSummary = ChapterRef & { verseCount: number };

export type BibleChapter = ChapterRef & {
  translation: BibleTranslation;
  verses: BibleVerse[];
  structure: ChapterStructure | null;
  previous: ChapterRef | null;
  next: ChapterRef | null;
};
