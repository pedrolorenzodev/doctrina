import { getBibleBook, type BibleBook } from "@doctrina/core/bible-books";
import { defaultEditionId } from "@/content/bible/default-edition";
import { contentKeysOf } from "@/content/bible/spanish-text";
import { spanishEdition } from "@/lib/spanish-edition";
import { getEditions } from "@/content/bible/editions";
import { translationMeta } from "@doctrina/core/bible/translation-meta";
import { getChapterUses, type VerseUse } from "@/content/get-verse-uses";
import { getChapterWordCounts } from "@/content/get-chapter-word-view";
import { getBibleChapter, getBibleTranslations } from "@/content/get-bible";
import { commentaryEdition, getChapterCommentary, type ChapterCommentary } from "@/content/bible/commentary";
import type { BibleVerse, ChapterRef, ChapterStructure } from "@doctrina/core/model/bible";
import type { Locale } from "@doctrina/core/locale";

export type ReaderTranslationView = {
  id: string;
  abbreviation: string;
  displayName: string;
  name: string;
  language: Locale;
  versification: string;
  verses: BibleVerse[];
  structure: ChapterStructure | null;
};

export type ReaderChapter = {
  book: BibleBook;
  chapter: number;
  defaultId: string;
  views: ReaderTranslationView[];
  previous: ChapterRef | null;
  next: ChapterRef | null;
  wordCounts: Record<string, number>;
  uses: Record<string, VerseUse[]>;
  commentary: ChapterCommentary | null;
};

export async function getReaderChapter(locale: Locale, bookId: string, chapter: number): Promise<ReaderChapter | null> {
  const book = getBibleBook(bookId);
  if (!book) return null;
  const defaultId = defaultEditionId(locale, book);
  const order = (await getEditions()).map((edition) => edition.id);
  const translations = await getBibleTranslations();
  const chapters = await Promise.all(
    translations.map((translation) => getBibleChapter(translation.id, book.id, chapter)),
  );
  const views = chapters
    .flatMap((entry) => (entry ? [entry] : []))
    .map((entry): ReaderTranslationView => {
      const meta = translationMeta[entry.translation.id];
      return {
        id: entry.translation.id,
        abbreviation: meta?.abbreviation ?? entry.translation.abbreviation ?? entry.translation.id,
        displayName: meta?.displayName ?? entry.translation.displayName ?? entry.translation.name,
        name: entry.translation.name,
        language: entry.translation.language,
        versification: entry.translation.versification,
        verses: entry.verses,
        structure: entry.structure,
      };
    })
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const reference = chapters.find((entry) => entry?.translation.id === defaultId);
  if (!reference) return null;
  const wordCounts = await getChapterWordCounts(book.id, chapter);
  const uses = await getChapterUses(
    locale,
    book.id,
    chapter,
    reference.verses.map((entry) => entry.verse),
    defaultId === spanishEdition
      ? (verse) =>
          (contentKeysOf(`${book.id}.${chapter}.${verse}`) ?? []).map((key): [number, number] => {
            const [, at = "0", number = "0"] = key.split(".");
            return [Number(at), Number(number)];
          })
      : undefined,
  );
  const commentary = await commentaryOf(locale, book.id, chapter, views);
  return {
    book,
    chapter,
    defaultId,
    views,
    previous: reference.previous,
    next: reference.next,
    wordCounts,
    uses,
    commentary,
  };
}

async function commentaryOf(
  locale: Locale,
  book: string,
  chapter: number,
  views: ReaderTranslationView[],
): Promise<ChapterCommentary | null> {
  const found = await commentaryEdition();
  const view = found ? views.find((candidate) => candidate.id === found) : undefined;
  if (!view) return null;
  return getChapterCommentary(
    locale,
    book,
    chapter,
    view.verses.map((entry) => entry.verse),
    new Set(view.structure?.sections.map((section) => section.from)),
  );
}
