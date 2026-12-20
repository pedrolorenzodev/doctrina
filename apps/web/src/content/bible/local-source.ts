import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { bibleVersification, normalizeBibleFile, type BibleRow } from "@doctrina/core/bible/normalize-bible";
import type { BibleSource } from "@/content/bible/bible-source";
import { sortChapters } from "@doctrina/core/bible/chapter-neighbors";
import { redSpansOf } from "@doctrina/core/bible/red-letters";
import { localDataDir } from "@/content/local-data-dir";
import type { BibleTranslation, ChapterStructure, ChapterSummary } from "@doctrina/core/model/bible";
import type { Locale } from "@doctrina/core/locale";

type StructureEntry = { s?: [number | string, string][]; p?: (number | string)[] };

type SourceEntry = {
  id: string;
  lang: Locale;
  name: string;
  licence: string;
  canon: number;
  abbreviation?: string;
  displayName?: string;
  versification?: string;
};

function readManifest(path: string): Promise<SourceEntry[]> {
  return readFile(path, "utf8").then((text) => JSON.parse(text) as SourceEntry[]);
}

export function createLocalBibleSource(): BibleSource {
  const extraManifest = process.env.EXTRA_BIBLES_MANIFEST;
  const manifest = Promise.all([
    extraManifest ? readManifest(extraManifest) : Promise.resolve([]),
    readManifest(join(localDataDir, "sources", "bibles.json")),
  ])
    .then(([extra, own]) => [...extra, ...own])
    .then(async (entries) => {
      const present = await Promise.all(
        entries.map((entry) =>
          access(join(localDataDir, "corpus", "bibles", `${entry.id}.json`)).then(
            () => true,
            () => false,
          ),
        ),
      );
      return entries.filter((_, index) => present[index]);
    });
  const loaded = new Map<string, Promise<BibleRow[]>>();
  const reds = new Map<string, Promise<Record<string, string[]>>>();
  const structures = new Map<string, Promise<Record<string, StructureEntry>>>();

  function structureOf(translationId: string): Promise<Record<string, StructureEntry>> {
    let pending = structures.get(translationId);
    if (!pending) {
      pending = readFile(join(localDataDir, "corpus", "bibles", `${translationId}.structure.json`), "utf8").then(
        (text) => JSON.parse(text) as Record<string, StructureEntry>,
        () => ({}),
      );
      structures.set(translationId, pending);
    }
    return pending;
  }

  function redPhrases(translationId: string): Promise<Record<string, string[]>> {
    let pending = reds.get(translationId);
    if (!pending) {
      pending = readFile(join(localDataDir, "corpus", "bibles", `${translationId}.red.json`), "utf8").then(
        (text) => JSON.parse(text) as Record<string, string[]>,
        () => ({}),
      );
      reds.set(translationId, pending);
    }
    return pending;
  }

  function rows(translationId: string): Promise<BibleRow[]> {
    let pending = loaded.get(translationId);
    if (!pending) {
      pending = readFile(join(localDataDir, "corpus", "bibles", `${translationId}.json`), "utf8").then((text) => {
        // TODO: lettered verses (Esth 1,1a) and a chapter 0 (Sirach prologue) are left out until the reader models them.
        const { rows: parsed, errors } = normalizeBibleFile(translationId, JSON.parse(text) as Record<string, string>);
        if (errors.length > 0) throw new Error(errors.slice(0, 5).join("\n"));
        return parsed;
      });
      loaded.set(translationId, pending);
    }
    return pending;
  }

  return {
    async translations() {
      return (await manifest).map((entry): BibleTranslation => ({
        id: entry.id,
        language: entry.lang,
        name: entry.name,
        licence: entry.licence,
        versification: bibleVersification[entry.id] ?? entry.versification ?? "",
        bookCount: entry.canon,
        ...(entry.abbreviation ? { abbreviation: entry.abbreviation } : {}),
        ...(entry.displayName ? { displayName: entry.displayName } : {}),
      }));
    },
    async chapterIndex(translationId) {
      const counts = new Map<string, ChapterSummary>();
      for (const row of await rows(translationId)) {
        const key = `${row.book}.${row.chapter}`;
        const entry = counts.get(key) ?? { book: row.book, chapter: row.chapter, verseCount: 0 };
        entry.verseCount += 1;
        counts.set(key, entry);
      }
      return sortChapters([...counts.values()]);
    },
    async chapterVerses(translationId, book, chapter) {
      const phrases = await redPhrases(translationId);
      return (await rows(translationId))
        .filter((row) => row.book === book && row.chapter === chapter)
        .map((row) => {
          const spans = redSpansOf(row.text, phrases[`${book}.${chapter}.${row.verse}`] ?? []);
          return spans.length > 0
            ? { verse: row.verse, text: row.text, red: spans }
            : { verse: row.verse, text: row.text };
        })
        .sort((a, b) => a.verse - b.verse);
    },
    async chapterStructure(translationId, book, chapter): Promise<ChapterStructure | null> {
      const entry = (await structureOf(translationId))[`${book}.${chapter}`];
      if (!entry) return null;
      return {
        sections: (entry.s ?? []).flatMap(([from, title]) => (typeof from === "number" ? [{ from, title }] : [])),
        paragraphs: (entry.p ?? []).filter((verse): verse is number => typeof verse === "number"),
      };
    },
    async verse(translationId, book, chapter, verse) {
      const row = (await rows(translationId)).find(
        (entry) => entry.book === book && entry.chapter === chapter && entry.verse === verse,
      );
      return row ? { verse: row.verse, text: row.text } : null;
    },
    async verseTexts(translationId, refs) {
      const wanted = new Set(refs.map((ref) => `${ref.book}.${ref.chapter}.${ref.verse}`));
      const found = new Map<string, string>();
      for (const row of await rows(translationId)) {
        const key = `${row.book}.${row.chapter}.${row.verse}`;
        if (wanted.has(key)) found.set(key, row.text);
      }
      return found;
    },
  };
}
