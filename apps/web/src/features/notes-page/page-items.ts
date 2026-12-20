import { bibleBooks, bookListName, getBibleBook } from "@doctrina/core/bible-books";
import { folderIdsOf, type Folder } from "@doctrina/core/folders";
import type { Highlight, HighlightColor } from "@doctrina/core/highlights";
import type { Locale } from "@doctrina/core/locale";
import type { Note } from "@doctrina/core/notes";
import { fold, searchWords } from "@doctrina/core/search-match";

export type UnitText = { text: string; place: string };

export type TextLookup = {
  unit: (translationId: string, book: string, chapter: number, verse: number) => UnitText | null;
  abbreviation: (translationId: string, book: string) => string;
  groupName: (book: string) => string;
  bookName: (book: string) => string;
};

export type ItemUnit = { verse: number; place: string; text: string | null; highlights: Highlight[] };

type ItemBase = {
  id: string;
  groupId: string;
  order: number;
  chapter: number;
  verse: number;
  translationId: string;
  book: string;
  place: string;
  translation: string;
  at: number;
  units: ItemUnit[];
};

export type NoteEntry = ItemBase & { kind: "note"; note: Note; folderIds: string[] };

export type HighlightEntry = ItemBase & {
  kind: "highlight";
  highlights: Highlight[];
  colors: HighlightColor[];
  verseTo: number;
};

export type PageEntry = NoteEntry | HighlightEntry;

export type PageTab = "all" | "notes" | "highlights";

export type FolderFilter = "all" | "none" | string;

export type PageFilters = {
  tab: PageTab;
  folder: FolderFilter;
  query: string;
  colors: HighlightColor[];
  sort: "book" | "recent";
};

export type PageRow = { kind: "group"; id: string; label: string } | { kind: "entry"; entry: PageEntry };

const crossVerseMs = 1000;

const letteredVerseFrom = 1000;

const fatherOrderBase = bibleBooks.length + 1;

export function isBibleBook(book: string): boolean {
  return getBibleBook(book) !== undefined;
}

export function groupOrder(book: string, fatherOrder: Map<string, number>): number {
  const bible = getBibleBook(book);
  return bible ? bible.ordinal : fatherOrderBase + (fatherOrder.get(book) ?? 0);
}

export function fatherWorkOrder(books: string[], lookup: TextLookup, locale: Locale): Map<string, number> {
  const works = [...new Set(books.filter((book) => !isBibleBook(book)))];
  works.sort((a, b) => lookup.groupName(a).localeCompare(lookup.groupName(b), locale));
  return new Map(works.map((work, index) => [work, index]));
}

export function bookGroupName(book: string, locale: Locale, fatherName: (book: string) => string): string {
  const bible = getBibleBook(book);
  return bible ? bookListName(bible, locale) : fatherName(book);
}

const unitKey = (translationId: string, book: string, chapter: number, verse: number) =>
  `${translationId}|${book}|${chapter}|${verse}`;

function highlightsByUnit(highlights: Highlight[]): Map<string, Highlight[]> {
  const map = new Map<string, Highlight[]>();
  for (const highlight of highlights) {
    const key = unitKey(highlight.translationId, highlight.book, highlight.chapter, highlight.verse);
    const list = map.get(key) ?? [];
    list.push(highlight);
    map.set(key, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.from - b.from);
  return map;
}

function unitsOf(
  translationId: string,
  book: string,
  chapter: number,
  from: number,
  to: number,
  lookup: TextLookup,
  byUnit: Map<string, Highlight[]>,
): ItemUnit[] {
  const units: ItemUnit[] = [];
  for (let verse = from; verse <= to; verse += 1) {
    const found = lookup.unit(translationId, book, chapter, verse);
    if (!found && verse !== from && verse !== to) continue;
    units.push({
      verse,
      place: found?.place ?? (isBibleBook(book) && verse < letteredVerseFrom ? String(verse) : ""),
      text: found?.text ?? null,
      highlights: byUnit.get(unitKey(translationId, book, chapter, verse)) ?? [],
    });
  }
  return units;
}

function placeOf(book: string, chapter: number, units: ItemUnit[], lookup: TextLookup): string {
  const name = lookup.bookName(book);
  const first = units[0]?.place ?? "";
  const last = units[units.length - 1]?.place ?? "";
  if (!isBibleBook(book)) return first === last || last === "" ? `${name} ${first}`.trim() : `${name} ${first}–${last}`;
  if (first === "") return `${name} ${chapter}`;
  return first === last || last === "" ? `${name} ${chapter}:${first}` : `${name} ${chapter}:${first}-${last}`;
}

export function buildEntries(
  notes: Note[],
  highlights: Highlight[],
  folders: Folder[],
  lookup: TextLookup,
  locale: Locale,
): { notes: NoteEntry[]; highlights: HighlightEntry[] } {
  const fatherOrder = fatherWorkOrder(
    [...notes, ...highlights].map((item) => item.book),
    lookup,
    locale,
  );
  const byUnit = highlightsByUnit(highlights);
  const noteEntries = notes.map((note): NoteEntry => {
    const units =
      note.verse === null
        ? []
        : unitsOf(
            note.translationId,
            note.book,
            note.chapter,
            note.verse,
            Math.max(note.verse, note.verseTo ?? note.verse),
            lookup,
            byUnit,
          );
    return {
      kind: "note",
      id: note.id,
      note,
      folderIds: folderIdsOf(note, folders),
      groupId: note.book,
      order: groupOrder(note.book, fatherOrder),
      chapter: note.chapter,
      verse: note.verse ?? 0,
      translationId: note.translationId,
      book: note.book,
      place: placeOf(note.book, note.chapter, units, lookup),
      translation: lookup.abbreviation(note.translationId, note.book),
      at: Math.max(note.createdAt, note.updatedAt),
      units,
    };
  });
  return { notes: noteEntries, highlights: highlightEntries(highlights, lookup, fatherOrder, byUnit) };
}

function highlightEntries(
  highlights: Highlight[],
  lookup: TextLookup,
  fatherOrder: Map<string, number>,
  byUnit: Map<string, Highlight[]>,
): HighlightEntry[] {
  const keys = [...byUnit.keys()].sort((a, b) => {
    const [, , , va = "0"] = a.split("|");
    const [, , , vb = "0"] = b.split("|");
    return a.slice(0, a.lastIndexOf("|")).localeCompare(b.slice(0, b.lastIndexOf("|"))) || Number(va) - Number(vb);
  });
  const runs: Highlight[][] = [];
  for (const key of keys) {
    const list = byUnit.get(key) ?? [];
    const previous = runs[runs.length - 1];
    const last = previous?.[previous.length - 1];
    const joins =
      previous &&
      last &&
      last.translationId === list[0]?.translationId &&
      last.book === list[0]?.book &&
      last.chapter === list[0]?.chapter &&
      Math.max(...previous.map((h) => h.verse)) + 1 === list[0]?.verse &&
      previous.some((before) =>
        list.some((after) => after.color === before.color && Math.abs(after.at - before.at) <= crossVerseMs),
      );
    if (joins) previous.push(...list);
    else runs.push([...list]);
  }
  return runs.flatMap((run): HighlightEntry[] => {
    const first = run[0];
    if (!first) return [];
    const verses = run.map((h) => h.verse);
    const from = Math.min(...verses);
    const to = Math.max(...verses);
    const units = unitsOf(first.translationId, first.book, first.chapter, from, to, lookup, byUnit);
    return [
      {
        kind: "highlight",
        id: first.id,
        highlights: run,
        colors: [...new Set([...run].sort((a, b) => a.verse - b.verse || a.from - b.from).map((h) => h.color))],
        groupId: first.book,
        order: groupOrder(first.book, fatherOrder),
        chapter: first.chapter,
        verse: from,
        verseTo: to,
        translationId: first.translationId,
        book: first.book,
        place: placeOf(first.book, first.chapter, units, lookup),
        translation: lookup.abbreviation(first.translationId, first.book),
        at: Math.max(...run.map((h) => h.at)),
        units,
      },
    ];
  });
}

const byBible = (a: PageEntry, b: PageEntry) => a.order - b.order || a.chapter - b.chapter || a.verse - b.verse;

export function noteHaystack(entry: NoteEntry, folders: Folder[]): string {
  const names = entry.folderIds.map((id) => folders.find((folder) => folder.id === id)?.name ?? "");
  return fold(`${entry.note.text} ${entry.place} ${entry.note.quote ?? ""} ${names.join(" ")}`);
}

export function highlightHaystack(entry: HighlightEntry): string {
  return fold(`${entry.units.map((unit) => unit.text ?? "").join(" ")} ${entry.place} ${entry.translation}`);
}

export function visibleRows(
  entries: { notes: NoteEntry[]; highlights: HighlightEntry[] },
  filters: PageFilters,
  folders: Folder[],
  groupLabel: (book: string) => string,
  frozenAt: Map<string, number> = new Map(),
): { rows: PageRow[]; count: number } {
  const words = searchWords(filters.query);
  const wantNotes = filters.tab !== "highlights";
  const wantHighlights = filters.tab !== "notes" && filters.folder === "all";
  const noteUnits = new Set(
    entries.notes.flatMap((entry) =>
      entry.note.verse === null ? [] : [unitKey(entry.translationId, entry.book, entry.chapter, entry.note.verse)],
    ),
  );
  const notes = wantNotes
    ? entries.notes.filter((entry) => {
        if (filters.folder === "none" && entry.folderIds.length > 0) return false;
        if (filters.folder !== "all" && filters.folder !== "none" && !entry.folderIds.includes(filters.folder))
          return false;
        const hay = noteHaystack(entry, folders);
        return words.every((word) => hay.includes(word));
      })
    : [];
  const highlights = wantHighlights
    ? entries.highlights.filter((entry) => {
        const single = entry.verse === entry.verseTo;
        if (
          filters.tab === "all" &&
          single &&
          noteUnits.has(unitKey(entry.translationId, entry.book, entry.chapter, entry.verse))
        )
          return false;
        const hay = highlightHaystack(entry);
        if (!words.every((word) => hay.includes(word))) return false;
        return filters.colors.length === 0 || entry.colors.some((color) => filters.colors.includes(color));
      })
    : [];
  const atOf = (entry: PageEntry) => frozenAt.get(entry.id) ?? entry.at;
  const all: PageEntry[] = [...notes, ...highlights].sort(
    filters.sort === "recent" ? (a, b) => atOf(b) - atOf(a) || byBible(a, b) : byBible,
  );
  const rows: PageRow[] = [];
  let current = "";
  let run = 0;
  for (const entry of all) {
    if (entry.groupId !== current) {
      current = entry.groupId;
      run += 1;
      rows.push({
        kind: "group",
        id: `g-${entry.groupId}${filters.sort === "recent" ? `-${run}` : ""}`,
        label: groupLabel(entry.groupId),
      });
    }
    rows.push({ kind: "entry", entry });
  }
  return { rows, count: all.length };
}

export function folderCount(notes: NoteEntry[], folder: FolderFilter): number {
  if (folder === "all") return notes.length;
  if (folder === "none") return notes.filter((entry) => entry.folderIds.length === 0).length;
  return notes.filter((entry) => entry.folderIds.includes(folder)).length;
}
