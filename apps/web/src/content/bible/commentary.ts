import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { getBibleBook } from "@doctrina/core/bible-books";
import type { Locale } from "@doctrina/core/locale";
import { extraBibleEditions } from "@/content/bible/local-source";
import { getChapterKeys } from "@/content/get-bible";

export type CommentaryPiece = { text: string; italic?: true; verses?: number[] };

export type CommentaryNote = {
  id: number;
  kind: "verse" | "section" | "overview";
  reference: string;
  title: string | null;
  from: number;
  to: number;
  span: number;
  anchor: number | null;
  mark: "heading" | "verse" | null;
  paragraphs: CommentaryPiece[][];
};

export type ChapterCommentary = { edition: string; notes: CommentaryNote[] };

type RawToken = { t?: string; i?: boolean; br?: boolean; v?: string };

type RawNote = {
  id: number;
  ref: string;
  start: string;
  end: string;
  linked_from: { verses: string[]; headings: [string, string][] };
  paragraphs: RawToken[][];
};

type Place = { book: string; chapter: number; number: number; printed: string };

type Index = { edition: string; byChapter: Map<string, RawNote[]>; abbreviations: Map<string, string>; books: RegExp };

const dash = "–";

function placeOf(key: string): Place {
  const [book = "", chapter = "0", printed = "0"] = key.split(".");
  return { book, chapter: Number(chapter), number: Number(/^\d+/.exec(printed)?.[0] ?? 0), printed };
}

const order = (place: Place) => place.chapter * 10000 + place.number;

const letter = /\p{L}/u;

function joinedRuns(tokens: RawToken[]): [string, boolean][] {
  const out: [string, boolean][] = [];
  let previousItalic: boolean | null = null;
  for (const token of tokens) {
    const last = out[out.length - 1];
    if (token.br) {
      if (last && !/[ \-–]$/.test(last[0]) && !/ —$/.test(last[0])) last[0] += " ";
      continue;
    }
    const [text, italic] = token.v !== undefined ? [`${token.v} `, false] : [token.t ?? "", Boolean(token.i)];
    if (
      previousItalic !== null &&
      italic !== previousItalic &&
      last &&
      letter.test(last[0].slice(-1)) &&
      letter.test(text.slice(0, 1))
    )
      last[0] += " ";
    if (last && last[1] === italic) last[0] += text;
    else out.push([text, italic]);
    previousItalic = italic;
  }
  if (out[0]) out[0][0] = out[0][0].trimStart();
  const end = out[out.length - 1];
  if (end) end[0] = end[0].trimEnd();
  return out.filter(([text]) => text.length > 0);
}

let index: Promise<Index | null> | null = null;

function loadIndex(): Promise<Index | null> {
  index ??= extraBibleEditions().then(async (editions) => {
    for (const { id, dir } of editions) {
      const path = join(dir, `${id}.notes.json`);
      const present = await access(path).then(
        () => true,
        () => false,
      );
      if (!present) continue;
      const notes = JSON.parse(await readFile(path, "utf8")) as RawNote[];
      const byChapter = new Map<string, RawNote[]>();
      const abbreviations = new Map<string, string>();
      for (const note of notes) {
        const start = placeOf(note.start);
        const end = placeOf(note.end);
        const abbreviation = /^((?:\d )?\p{L}+)\s(?=\d)/u.exec(note.ref)?.[1];
        if (abbreviation && !abbreviations.has(start.book)) abbreviations.set(start.book, abbreviation);
        const chapters =
          start.book === end.book
            ? [[start.book, start.chapter, end.chapter] as const]
            : [[start.book, start.chapter, 200] as const, [end.book, 1, end.chapter] as const];
        for (const [book, first, last] of chapters) {
          for (let chapter = first; chapter <= last; chapter += 1) {
            const key = `${book}.${chapter}`;
            byChapter.set(key, [...(byChapter.get(key) ?? []), note]);
          }
        }
      }
      const names = [...new Set(abbreviations.values())]
        .sort((a, b) => b.length - a.length)
        .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const books = new RegExp(
        `(\\()|(\\.\\s)|(?<![\\p{L}\\d])(${names.join("|")})\\s(?=\\d)|(?<![\\p{L}\\d])(vv?\\.)\\s(\\d+)(?:-(\\d+))?|(?<![\\p{L}\\d])(\\d{1,3}),(\\d{1,3})(?:-(\\d{1,3}))?(?![,\\d])`,
        "gu",
      );
      return { edition: id, byChapter, abbreviations, books };
    }
    return null;
  });
  return index;
}

export async function commentaryEdition(): Promise<string | null> {
  return (await loadIndex())?.edition ?? null;
}

function bookName(book: string, locale: Locale): string {
  return getBibleBook(book)?.names[locale] ?? book;
}

function referenceOf(start: Place, end: Place, locale: Locale): string {
  const first = `${bookName(start.book, locale)} ${start.chapter}:${start.printed}`;
  if (start.book !== end.book) return `${first}${dash}${bookName(end.book, locale)} ${end.chapter}:${end.printed}`;
  if (start.chapter !== end.chapter) return `${first}${dash}${end.chapter}:${end.printed}`;
  if (start.printed === end.printed) return first;
  return `${first}${dash}${end.printed}`;
}

type ChapterVerse = { id: number; place: Place };

function linkedPieces(
  text: string,
  italic: boolean,
  context: {
    own: string;
    chapter: number;
    inChapter: boolean;
    books: RegExp;
    idsBetween: (a: number, b: number) => number[];
  },
): CommentaryPiece[] {
  const pieces: CommentaryPiece[] = [];
  const plain = (value: string) => {
    if (value) pieces.push(italic ? { text: value, italic: true } : { text: value });
  };
  const pattern = new RegExp(context.books.source, context.books.flags);
  let book = context.own;
  let last = 0;
  for (let found = pattern.exec(text); found; found = pattern.exec(text)) {
    if (found[1] || found[2]) {
      book = context.own;
      continue;
    }
    if (found[3]) {
      book = found[3];
      continue;
    }
    let from: number | null = null;
    let to: number | null = null;
    if (found[4] && context.inChapter) {
      from = Number(found[5]);
      to = found[6] ? Number(found[6]) : from;
    } else if (found[7] && book === context.own && Number(found[7]) === context.chapter) {
      from = Number(found[8]);
      to = found[9] ? Number(found[9]) : from;
    }
    if (from === null || to === null || to < from) continue;
    const verses = context.idsBetween(from, to);
    if (verses.length === 0) continue;
    plain(text.slice(last, found.index));
    pieces.push({ text: found[0], ...(italic ? { italic: true as const } : {}), verses });
    last = found.index + found[0].length;
  }
  plain(text.slice(last));
  return pieces;
}

export async function getChapterCommentary(
  locale: Locale,
  book: string,
  chapter: number,
  verses: number[],
  headings: Set<number>,
): Promise<ChapterCommentary | null> {
  const loaded = await loadIndex();
  if (!loaded) return null;
  const raw = loaded.byChapter.get(`${book}.${chapter}`);
  if (!raw || verses.length === 0) return null;
  const keys = await getChapterKeys(loaded.edition, book, chapter);
  if (keys.length !== verses.length) return null;
  const shown: ChapterVerse[] = keys.map((key, at) => ({ id: verses[at]!, place: placeOf(key) }));
  const own = loaded.abbreviations.get(book) ?? "";
  const idsBetween = (first: number, last: number) => {
    const inside = (place: Place) => place.chapter === chapter && place.number >= first && place.number <= last;
    const start = shown.findIndex((entry) => inside(entry.place));
    const end = shown.findLastIndex((entry) => inside(entry.place));
    return start < 0 ? [] : shown.slice(start, end + 1).map((entry) => entry.id);
  };
  const notes = raw.flatMap((note): CommentaryNote[] => {
    const start = placeOf(note.start);
    const end = placeOf(note.end);
    const low = start.book === book ? order(start) : -1;
    const high = end.book === book ? order(end) : Number.MAX_SAFE_INTEGER;
    const covers = (place: Place) => order(place) >= low && order(place) <= high;
    const from = shown.findIndex((entry) => covers(entry.place));
    const to = shown.findLastIndex((entry) => covers(entry.place));
    if (from < 0) return [];
    const kind =
      note.linked_from.verses.length > 0 ? "verse" : note.linked_from.headings.length > 0 ? "section" : "overview";
    const startsHere = kind !== "overview" && start.book === book && start.chapter === chapter;
    const anchorAt = startsHere
      ? Math.max(
          shown.findIndex(
            (entry) => `${entry.place.book}.${entry.place.chapter}.${entry.place.printed}` === note.start,
          ),
          from,
        )
      : -1;
    const anchor = anchorAt >= 0 ? shown[anchorAt]!.id : null;
    const inChapter = start.book === book && end.book === book && start.chapter === chapter && end.chapter === chapter;
    const context = { own, chapter, inChapter, books: loaded.books, idsBetween };
    return [
      {
        id: note.id,
        kind,
        reference: referenceOf(start, end, locale),
        title: note.linked_from.headings[0]?.[1] ?? null,
        from,
        to,
        span:
          (start.book === end.book ? 0 : 100000) + (end.chapter - start.chapter) * 1000 + (end.number - start.number),
        anchor,
        mark: anchor === null ? null : kind === "section" && headings.has(anchor) ? "heading" : "verse",
        paragraphs: note.paragraphs
          .map((tokens) => joinedRuns(tokens).flatMap(([text, italic]) => linkedPieces(text, italic, context)))
          .filter((pieces) => pieces.length > 0),
      },
    ];
  });
  if (notes.length === 0) return null;
  notes.sort((a, b) => (a.anchor === null ? 0 : a.from + 1) - (b.anchor === null ? 0 : b.from + 1) || b.span - a.span);
  return { edition: loaded.edition, notes };
}
