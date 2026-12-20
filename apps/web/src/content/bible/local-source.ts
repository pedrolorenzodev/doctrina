import { access, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  bibleVersification,
  normalizeBibleFile,
  type BibleRow,
  type DisplayOverride,
} from "@doctrina/core/bible/normalize-bible";
import type { BibleSource } from "@/content/bible/bible-source";
import { sortChapters } from "@doctrina/core/bible/chapter-neighbors";
import { redSpansOf } from "@doctrina/core/bible/red-letters";
import { localDataDir } from "@/content/local-data-dir";
import { lookupQuery } from "@doctrina/core/bible-reference/lookup";
import type { BibleTranslation, ChapterStructure, ChapterSummary, ParallelPassage } from "@doctrina/core/model/bible";
import type { Locale } from "@doctrina/core/locale";

type StructureEntry = { s?: [number | string, string, ...unknown[]][]; p?: (number | string)[] };

type SourceEntry = {
  id: string;
  lang: Locale;
  name: string;
  licence: string;
  canon: number;
  abbreviation?: string;
  displayName?: string;
  versification?: string;
  dir?: string;
};

const biblesDir = join(localDataDir, "corpus", "bibles");

function readManifest(path: string): Promise<SourceEntry[]> {
  return readFile(path, "utf8").then((text) =>
    (JSON.parse(text) as SourceEntry[]).map((entry) =>
      entry.dir ? { ...entry, dir: resolve(dirname(path), entry.dir) } : entry,
    ),
  );
}

let extraEntries: Promise<SourceEntry[]> | null = null;

export function extraBibleEditions(): Promise<{ id: string; dir: string }[]> {
  const path = process.env.EXTRA_BIBLES_MANIFEST;
  if (!path) return Promise.resolve([]);
  extraEntries ??= readManifest(path).catch(() => []);
  return extraEntries.then((entries) => entries.map((entry) => ({ id: entry.id, dir: entry.dir ?? biblesDir })));
}

export function chapterRowKeys(rows: BibleRow[], book: string, chapter: number): string[] {
  return rows
    .filter((row) => row.book === book && row.chapter === chapter)
    .sort((a, b) => a.position - b.position)
    .map((row) => row.key);
}

const bookAtStart = /^((?:\d )?\p{Lu}\p{Ll}*)\s/u;

function parallelPassages(labels: unknown): ParallelPassage[] {
  if (!Array.isArray(labels)) return [];
  let book = "";
  return labels.flatMap((label): ParallelPassage[] => {
    if (typeof label !== "string") return [];
    book = bookAtStart.exec(label)?.[1] ?? book;
    const query = (bookAtStart.test(label) ? label : `${book} ${label}`)
      .replace(/(\d+),(\d+)/g, "$1:$2")
      .replace(/(\d)\.(\d)/g, "$1,$2");
    const href = lookupQuery(query, "es").route?.href;
    return href ? [{ label, href }] : [];
  });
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
          access(join(entry.dir ?? biblesDir, `${entry.id}.json`)).then(
            () => true,
            () => false,
          ),
        ),
      );
      return entries.filter((_, index) => present[index]);
    });
  const fileOf = (translationId: string, suffix: string) =>
    manifest.then((entries) =>
      join(entries.find((entry) => entry.id === translationId)?.dir ?? biblesDir, `${translationId}${suffix}`),
    );
  const loaded = new Map<string, Promise<BibleRow[]>>();
  const reds = new Map<string, Promise<Record<string, string[]>>>();
  const structures = new Map<string, Promise<Record<string, StructureEntry>>>();

  function structureOf(translationId: string): Promise<Record<string, StructureEntry>> {
    let pending = structures.get(translationId);
    if (!pending) {
      pending = fileOf(translationId, ".structure.json")
        .then((path) => readFile(path, "utf8"))
        .then(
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
      pending = fileOf(translationId, ".red.json")
        .then((path) => readFile(path, "utf8"))
        .then(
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
      pending = Promise.all([
        fileOf(translationId, ".json").then((path) => readFile(path, "utf8")),
        fileOf(translationId, ".display.json")
          .then((path) => readFile(path, "utf8"))
          .then(
            (text) => JSON.parse(text) as Record<string, DisplayOverride>,
            () => ({}),
          ),
      ]).then(([text, display]) => {
        const { rows: parsed, errors } = normalizeBibleFile(
          translationId,
          JSON.parse(text) as Record<string, string>,
          display,
        );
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
        .sort((a, b) => a.position - b.position)
        .map((row) => {
          const spans = redSpansOf(row.text, phrases[`${book}.${chapter}.${row.verse}`] ?? []);
          return {
            verse: row.verse,
            text: row.text,
            ...(spans.length > 0 ? { red: spans } : {}),
            ...(row.label !== undefined ? { label: row.label } : {}),
          };
        });
    },
    async chapterStructure(translationId, book, chapter): Promise<ChapterStructure | null> {
      const entry = (await structureOf(translationId))[`${book}.${chapter}`];
      if (!entry) return null;
      const byKey = new Map(
        (await rows(translationId))
          .filter((row) => row.book === book && row.chapter === chapter)
          .map((row) => [row.key, row.verse]),
      );
      const idOf = (from: number | string): number | undefined =>
        typeof from === "number" ? from : byKey.get(from.includes(".") ? from : `${book}.${chapter}.${from}`);
      return {
        sections: (entry.s ?? []).flatMap(([from, title, parallels]) => {
          const id = idOf(from);
          if (id === undefined) return [];
          const passages = parallelPassages(parallels);
          return [passages.length > 0 ? { from: id, title, parallels: passages } : { from: id, title }];
        }),
        paragraphs: (entry.p ?? []).flatMap((from) => {
          const id = idOf(from);
          return id === undefined ? [] : [id];
        }),
      };
    },
    async chapterKeys(translationId, book, chapter) {
      return chapterRowKeys(await rows(translationId), book, chapter);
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
