import { useEffect, useState } from "react";
import { getBibleBook } from "@doctrina/core/bible-books";
import type { Locale } from "@doctrina/core/locale";
import { translationMeta } from "@doctrina/core/bible/translation-meta";
import type { FatherNoteWork } from "@/features/notes-page/father-note-work";
import { spanishEdition, spanishEditionAbbreviation } from "@/lib/spanish-edition";

type VerseRow = { verse: number; text: string; label?: string };
type ChapterView = { id: string; abbreviation: string; verses: VerseRow[] };
type ChapterTexts = Map<string, Map<number, { text: string; place: string }>>;
type WorkTexts = {
  name: string;
  href: string;
  editions: Map<string, { view: string; abbreviation: string }>;
  units: Map<string, { text: string; place: string; locator: string }>;
  fetched: Set<number>;
};

export type Need = { book: string; chapter: number; verse: number };

const concurrency = 4;
const firstScreen = 10;

const chapters = new Map<string, ChapterTexts | "failed">();
const works = new Map<string, WorkTexts>();
const abbreviations = new Map<string, string>();
const inFlight = new Set<string>();

const chapterKey = (book: string, chapter: number) => `${book}|${chapter}`;

async function loadChapter(locale: Locale, book: string, chapter: number): Promise<void> {
  const key = chapterKey(book, chapter);
  try {
    const response = await fetch(`/api/bible/${locale}/${book}/${chapter}`);
    if (!response.ok) throw new Error(String(response.status));
    const data = (await response.json()) as { views: ChapterView[] };
    const byTranslation: ChapterTexts = new Map();
    for (const view of data.views) {
      abbreviations.set(view.id, view.abbreviation);
      byTranslation.set(
        view.id,
        new Map(view.verses.map((row) => [row.verse, { text: row.text, place: row.label ?? String(row.verse) }])),
      );
    }
    chapters.set(key, byTranslation);
  } catch {
    chapters.set(key, "failed");
  }
}

async function loadWork(locale: Locale, work: string, ordinals: number[]): Promise<void> {
  const known = works.get(work) ?? {
    name: "",
    href: "",
    editions: new Map(),
    units: new Map(),
    fetched: new Set<number>(),
  };
  try {
    const response = await fetch(`/api/father-text/${locale}/${encodeURIComponent(work)}?o=${ordinals.join(",")}`);
    if (!response.ok) throw new Error(String(response.status));
    const data = (await response.json()) as FatherNoteWork;
    known.name = data.name;
    known.href = data.href;
    for (const edition of data.editions) {
      known.editions.set(edition.key, { view: edition.view, abbreviation: edition.abbreviation });
      for (const division of edition.divisions)
        known.units.set(`${edition.key}|${division.ordinal}`, {
          text: division.text,
          place: division.place,
          locator: division.locator,
        });
    }
  } catch {
    known.name ||= work;
  }
  for (const ordinal of ordinals) known.fetched.add(ordinal);
  works.set(work, known);
}

export function workOf(book: string): WorkTexts | null {
  return works.get(book) ?? null;
}

export function isSettled(need: Need): boolean {
  if (getBibleBook(need.book)) return chapters.has(chapterKey(need.book, need.chapter));
  return works.get(need.book)?.fetched.has(need.verse) ?? false;
}

export const textLookup = {
  unit(translationId: string, book: string, chapter: number, verse: number) {
    if (getBibleBook(book)) {
      const loaded = chapters.get(chapterKey(book, chapter));
      return loaded && loaded !== "failed" ? (loaded.get(translationId)?.get(verse) ?? null) : null;
    }
    const unit = works.get(book)?.units.get(`${translationId}|${verse}`);
    return unit ? { text: unit.text, place: unit.place } : null;
  },
  abbreviation(translationId: string, book: string) {
    if (!getBibleBook(book)) return works.get(book)?.editions.get(translationId)?.abbreviation ?? "";
    if (translationId === spanishEdition && spanishEditionAbbreviation) return spanishEditionAbbreviation;
    return (
      abbreviations.get(translationId) ?? translationMeta[translationId]?.abbreviation ?? translationId.toUpperCase()
    );
  },
  bookName(book: string) {
    return works.get(book)?.name || book;
  },
};

const listeners = new Set<() => void>();

const queue: { key: string; run: () => Promise<void> }[] = [];
let running = 0;

function pump() {
  while (running < concurrency && queue.length > 0) {
    const job = queue.shift()!;
    running += 1;
    void job.run().finally(() => {
      running -= 1;
      inFlight.delete(job.key);
      listeners.forEach((listener) => listener());
      pump();
    });
  }
}

function enqueue(key: string, run: () => Promise<void>) {
  if (inFlight.has(key)) return;
  inFlight.add(key);
  queue.push({ key, run });
}

export function useItemTexts(locale: Locale, needs: Need[]) {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((count) => count + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    const workOrdinals = new Map<string, number[]>();
    for (const need of needs) {
      if (isSettled(need)) continue;
      if (getBibleBook(need.book)) {
        enqueue(`c:${chapterKey(need.book, need.chapter)}`, () => loadChapter(locale, need.book, need.chapter));
        continue;
      }
      const list = workOrdinals.get(need.book) ?? [];
      if (!list.includes(need.verse)) list.push(need.verse);
      workOrdinals.set(need.book, list);
    }
    for (const [work, ordinals] of workOrdinals)
      enqueue(`w:${work}:${ordinals.join(",")}`, () => loadWork(locale, work, ordinals));
    pump();
  }, [needs, locale, version]);

  const ready = needs.length === 0 || needs.slice(0, firstScreen).every(isSettled);
  return { version, ready, isSettled };
}
