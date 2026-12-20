import type { BibleTranslation, BibleVerse, ChapterStructure, ChapterSummary } from "@doctrina/core/model/bible";

export type VerseRef = { book: string; chapter: number; verse: number };

export type BibleSource = {
  translations(): Promise<BibleTranslation[]>;
  chapterIndex(translationId: string): Promise<ChapterSummary[]>;
  chapterVerses(translationId: string, book: string, chapter: number): Promise<BibleVerse[]>;
  chapterStructure(translationId: string, book: string, chapter: number): Promise<ChapterStructure | null>;
  chapterKeys?(translationId: string, book: string, chapter: number): Promise<string[]>;
  verse(translationId: string, book: string, chapter: number, verse: number): Promise<BibleVerse | null>;
  verseTexts(translationId: string, refs: VerseRef[]): Promise<Map<string, string>>;
};
