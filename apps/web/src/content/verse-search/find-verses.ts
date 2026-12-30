import type { FoundVerse, VerseSearchResponse } from "@doctrina/core/bible-search/response";
import { queryLanguage } from "@doctrina/core/bible-search/query-language";
import { searchVerses } from "@doctrina/core/bible-search/search-verses";
import type { SearchableVerse } from "@doctrina/core/bible-search/types";
import { locales, type Locale } from "@doctrina/core/locale";
import { spanishEdition } from "@/lib/spanish-edition";
import { findByMeaning } from "@/content/verse-meaning/find-by-meaning";
import { getVerseLibrary, printedIn, verseIn, type VerseLibrary } from "@/content/verse-search/verse-indexes";
import { readerVerseHref, verseId, verseReference } from "@/content/verse-search/verse-place";

export type VerseSearchMode = "words" | "meaning";

export type VerseSearchRequest = {
  query: string;
  locale: Locale;
  edition: string | null;
  offset: number;
  limit: number;
  mode: VerseSearchMode;
};

const firstIn: Record<Locale, string[]> = {
  es: [...(spanishEdition ? [spanishEdition] : []), "rv1909"],
  en: ["web-c", "bsb", "kjv", "dra"],
};

function preferredEditions(library: VerseLibrary, { query, locale, edition }: VerseSearchRequest): string[] {
  const language = queryLanguage(library.indexes, query) ?? locale;
  const ids = library.indexes.map((index) => index.id);
  const sameLanguage = (id: string) => library.editions.get(id)?.language === language;
  const reading = edition ? [edition] : [];
  const order = [
    ...reading.filter(sameLanguage),
    ...firstIn[language],
    ...ids.filter(sameLanguage),
    ...reading,
    ...ids,
  ];
  return [...new Set(order)].filter((id) => ids.includes(id));
}

function hrefFor(library: VerseLibrary, locale: Locale, entry: SearchableVerse): string | null {
  const key = `${entry.book}.${entry.chapter}`;
  const readableIn = [locale, ...locales].find((candidate) => library.readable[candidate].has(key));
  return readableIn ? readerVerseHref(readableIn, entry) : null;
}

function present(
  library: VerseLibrary,
  locale: Locale,
  editionId: string,
  entry: SearchableVerse,
  match: Pick<FoundVerse, "marks" | "quality">,
): FoundVerse[] {
  const edition = library.editions.get(editionId);
  const href = hrefFor(library, locale, entry);
  if (!edition || !href) return [];
  return [
    {
      id: verseId({ edition: editionId, book: entry.book, chapter: entry.chapter, verse: entry.verse }),
      edition: editionId,
      abbreviation: edition.abbreviation,
      editionName: edition.displayName,
      language: edition.language,
      reference: verseReference(locale, entry.book, printedIn(library, editionId, entry)),
      href,
      text: entry.text,
      ...match,
    },
  ];
}

export async function findVerses(request: VerseSearchRequest): Promise<VerseSearchResponse | null> {
  const { query, locale, offset, limit } = request;
  const library = await getVerseLibrary();
  if (!library || library.indexes.length === 0) return { query, total: 0, verses: [] };
  const preferred = preferredEditions(library, request);
  if (request.mode === "words") {
    const { total, hits } = searchVerses(library.indexes, query, { preferred, offset, limit });
    return {
      query,
      total,
      verses: hits.flatMap((hit) =>
        present(library, locale, hit.edition, hit, { marks: hit.marks, quality: hit.quality }),
      ),
    };
  }
  const matches = await findByMeaning(query, { editions: preferred, limit: offset + limit + 1 });
  if (!matches) return null;
  const verses = matches.flatMap((match) => {
    const index = library.indexes.find((candidate) => candidate.id === match.edition);
    const entry = index && verseIn(index, match.book, match.chapter, match.verse);
    return entry ? present(library, locale, match.edition, entry, { marks: [], quality: "meaning" }) : [];
  });
  return { query, total: verses.length, verses: verses.slice(offset, offset + limit) };
}

export async function warmVerseSearch(): Promise<void> {
  await getVerseLibrary();
}
