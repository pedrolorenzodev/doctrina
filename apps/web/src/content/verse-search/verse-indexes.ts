import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";
import { normalizeBibleFile, type DisplayOverride } from "@doctrina/core/bible/normalize-bible";
import type { SearchableVerse } from "@doctrina/core/bible-search/types";
import { prepareVerseSearch } from "@doctrina/core/bible-search/search-verses";
import { buildVerseIndex, type VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { locales, type Locale } from "@doctrina/core/locale";
import type { BibleTranslation } from "@doctrina/core/model/bible";
import { getEditions, type Edition } from "@/content/bible/editions";
import { extraBibleEditions } from "@/content/bible/local-source";
import { supabaseCorpus } from "@/content/corpus-env";
import { getBibleTranslations, getReadableChapters } from "@/content/get-bible";
import { printedPlace } from "@/content/verse-search/verse-place";
import { localDataDir } from "@/content/local-data-dir";

export type VerseLibrary = {
  indexes: VerseIndex[];
  printed: Map<string, Map<string, string>>;
  editions: Map<string, Edition>;
  readable: Record<Locale, Set<string>>;
};

const biblesDir = join(localDataDir, "corpus", "bibles");

const chapterKey = (book: string, chapter: number) => `${book}.${chapter}`;

const verseKey = (book: string, chapter: number, verse: number) => `${book}.${chapter}.${verse}`;

async function readableChapters(locale: Locale): Promise<Set<string>> {
  return new Set((await getReadableChapters(locale)).map(({ book, chapter }) => chapterKey(book, chapter)));
}

type EditionVerses = { verses: SearchableVerse[]; printed: Map<string, string> };

async function versesOf(translation: BibleTranslation, dir: string): Promise<EditionVerses> {
  const [text, display] = await Promise.all([
    readFile(join(dir, `${translation.id}.json`), "utf8"),
    readFile(join(dir, `${translation.id}.display.json`), "utf8").catch(() => "{}"),
  ]);
  const raw = JSON.parse(text) as Record<string, string>;
  await nextTurn();
  const { rows, errors } = normalizeBibleFile(
    translation.id,
    raw,
    JSON.parse(display) as Record<string, DisplayOverride>,
  );
  if (errors.length > 0) throw new Error(errors.slice(0, 5).join("\n"));
  await nextTurn();
  const overrides = JSON.parse(display) as Record<string, DisplayOverride>;
  const printed = new Map<string, string>();
  const verses = rows.map(({ book, chapter, verse, text: words, label, key }): SearchableVerse => {
    const place = printedPlace(key, overrides[key]?.label);
    if (place !== `${chapter}:${verse}`) printed.set(verseKey(book, chapter, verse), place);
    return { book, chapter, verse, text: words, ...(label !== undefined ? { label } : {}) };
  });
  return { verses, printed };
}

async function loadLibrary(): Promise<VerseLibrary> {
  const [translations, editions, extra] = await Promise.all([
    getBibleTranslations(),
    getEditions(),
    extraBibleEditions(),
  ]);
  const readable = {} as Record<Locale, Set<string>>;
  for (const locale of locales) readable[locale] = await readableChapters(locale);
  const library: VerseLibrary = {
    indexes: [],
    printed: new Map(),
    editions: new Map(editions.map((edition) => [edition.id, edition])),
    readable,
  };
  for (const translation of translations) {
    if (!library.editions.has(translation.id)) continue;
    const dir = extra.find((entry) => entry.id === translation.id)?.dir ?? biblesDir;
    const { verses: all, printed } = await versesOf(translation, dir);
    library.printed.set(translation.id, printed);
    const verses = all.filter(({ book, chapter }) =>
      locales.some((locale) => readable[locale].has(chapterKey(book, chapter))),
    );
    library.indexes.push(
      buildVerseIndex({
        id: translation.id,
        language: translation.language,
        versification: translation.versification,
        verses,
      }),
    );
    await nextTurn();
  }
  prepareVerseSearch(library.indexes);
  return library;
}

const versesByKey = new WeakMap<VerseIndex, Map<string, SearchableVerse>>();

export function verseIn(index: VerseIndex, book: string, chapter: number, verse: number): SearchableVerse | undefined {
  let byKey = versesByKey.get(index);
  if (!byKey) {
    byKey = new Map(index.verses.map((entry) => [verseKey(entry.book, entry.chapter, entry.verse), entry]));
    versesByKey.set(index, byKey);
  }
  return byKey.get(verseKey(book, chapter, verse));
}

export function printedIn(library: VerseLibrary, edition: string, entry: SearchableVerse): string {
  const { book, chapter, verse } = entry;
  return library.printed.get(edition)?.get(verseKey(book, chapter, verse)) ?? `${chapter}:${verse}`;
}

let library: Promise<VerseLibrary> | null = null;

export function getVerseLibrary(): Promise<VerseLibrary | null> {
  if (supabaseCorpus()) return Promise.resolve(null);
  library ??= loadLibrary().catch((error: unknown) => {
    library = null;
    throw error;
  });
  return library;
}
