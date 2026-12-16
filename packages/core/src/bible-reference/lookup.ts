import { bibleBooks, getBibleBook } from "@doctrina/core/bible-books";
import { detectQueryLanguage, lookupStructure } from "@doctrina/core/bible-reference/language";
import { type BookId, type NameLanguage, nameKey } from "@doctrina/core/bible-reference/names";
import {
  contextAfter,
  type ParseError,
  parseReferences,
  type ReferenceContext,
  splitReferenceParts,
} from "@doctrina/core/bible-reference/parse";
import { partCanBecomeValid, type PartState } from "@doctrina/core/bible-reference/part-state";
import {
  type ResolveError,
  type ResolvedPassage,
  resolveReferences,
  type VersesPerChapter,
} from "@doctrina/core/bible-reference/resolve";
import { type Route, routeFor } from "@doctrina/core/bible-reference/route";

const nb = " ";
const dash = "–";

export type LookupProblem = {
  code: ParseError | ResolveError;
  book: BookId | null;
  chapter: number | null;
  count: number | null;
  suggestion: string | null;
  suggestionOwn: string | null;
};

export type InheritedLevel = "verse" | "chapter" | "chapter-verse";

export type LookupItem = {
  index: number;
  source: string;
  full: string;
  book: BookId | null;
  inherited: InheritedLevel | null;
  inheritedChapter: number | null;
  closed: boolean;
  viability: PartState;
  errorNow: boolean;
  passage: ResolvedPassage | null;
  label: string;
  muted: string;
  completeName: boolean;
  problem: LookupProblem | null;
  sameBookAsPrevious: boolean;
};

export type LookupQuery = {
  items: LookupItem[];
  language: NameLanguage;
  passages: ResolvedPassage[];
  route: Route;
};

export function bookName(book: BookId, language: NameLanguage): string {
  return getBibleBook(book)?.names[language] ?? book;
}

export function passageLabel(passage: ResolvedPassage, language: NameLanguage): string {
  const name = bookName(passage.book, language);
  const first = passage.spans[0];
  const last = passage.spans[passage.spans.length - 1];
  if (!first || !last) return name;
  if (passage.kind !== "verses") {
    const to = last.to.chapter !== first.from.chapter ? `${dash}${last.to.chapter}` : "";
    return `${name}${nb}${first.from.chapter}${to}`;
  }
  let lastChapter: number | null = null;
  const pieces = passage.spans.map(({ from, to }) => {
    let piece: string;
    if (from.chapter !== to.chapter) piece = `${from.chapter}:${from.verse}${dash}${to.chapter}:${to.verse}`;
    else {
      const head = lastChapter === from.chapter ? "" : `${from.chapter}:`;
      piece = `${head}${from.verse}${to.verse !== from.verse ? `${dash}${to.verse}` : ""}`;
    }
    lastChapter = to.chapter;
    return piece;
  });
  return `${name}${nb}${pieces.join(", ")}`;
}

function problemOf(
  code: ParseError | ResolveError,
  book: BookId | null,
  chapter: number | null,
  structure: VersesPerChapter,
  language: NameLanguage,
): LookupProblem {
  const counts = book ? structure[book] : undefined;
  const plain = { code, book, chapter, count: null, suggestion: null, suggestionOwn: null };
  if (!book || !counts) return plain;
  const name = bookName(book, language);
  if (code === "chapter-out-of-range") {
    const count = counts.length;
    return { ...plain, count, suggestion: `${name}${nb}${count}`, suggestionOwn: String(count) };
  }
  if (code === "verse-out-of-range" && chapter !== null) {
    const count = counts[chapter - 1] ?? 0;
    return { ...plain, count, suggestion: `${name}${nb}${chapter}:${count}`, suggestionOwn: String(count) };
  }
  return plain;
}

function namesMatch(source: string, book: BookId): boolean {
  const key = nameKey(source);
  const entry = getBibleBook(book);
  return entry !== undefined && (key === nameKey(entry.names.es) || key === nameKey(entry.names.en));
}

function inheritedLevelOf(source: string, context: ReferenceContext): InheritedLevel {
  if (/^\d+\s*:/.test(source)) return "chapter-verse";
  return context.chapter === null ? "chapter" : "verse";
}

function mutedPrefix(book: BookId, level: InheritedLevel, chapter: number | null, language: NameLanguage): string {
  return `${bookName(book, language)}${nb}${level === "verse" && chapter !== null ? `${chapter}:` : ""}`;
}

export function lookupQuery(text: string, siteLanguage: NameLanguage, lastClosed = false): LookupQuery {
  const sources = splitReferenceParts(text);
  const parsed = parseReferences(text);
  const detected = detectQueryLanguage(parsed, siteLanguage);
  const language: NameLanguage = detected === "unknown" ? siteLanguage : detected;
  const structure = lookupStructure(language);
  const resolved = resolveReferences(parsed, structure);
  let context: ReferenceContext | null = null;
  const items: LookupItem[] = [];
  resolved.forEach((part, index) => {
    const before = context;
    const parsedPart = parsed[index];
    context = parsedPart && !("error" in parsedPart) ? contextAfter(parsedPart.passage) : null;
    const source = sources[index]?.source ?? part.source;
    const inheritsFrom = /\p{L}/u.test(source) ? null : before;
    const level = inheritsFrom ? inheritedLevelOf(source, inheritsFrom) : null;
    const isLast = index === resolved.length - 1;
    const closed = (sources[index]?.closed ?? false) || (isLast && lastClosed);
    const muted = inheritsFrom && level ? mutedPrefix(inheritsFrom.book, level, inheritsFrom.chapter, language) : "";
    const previous = items[index - 1];
    const base = {
      index,
      source,
      full: muted ? `${muted.replace(nb, " ")}${source}` : source,
      inherited: level,
      inheritedChapter: inheritsFrom?.chapter ?? null,
      closed,
    };

    if ("error" in part) {
      const raw = parsedPart && !("error" in parsedPart) ? parsedPart.passage : null;
      const book = raw?.book ?? inheritsFrom?.book ?? null;
      const viability = partCanBecomeValid(source, before, structure) ? "forming" : "dead";
      items.push({
        ...base,
        book,
        viability,
        errorNow: viability === "dead" || closed,
        passage: null,
        label: source,
        muted,
        completeName: false,
        problem: problemOf(part.error, book, raw?.ranges[0]?.start.chapter ?? null, structure, language),
        sameBookAsPrevious: inheritsFrom !== null && previous?.book === inheritsFrom.book,
      });
      return;
    }

    const passage = part.passage;
    const full = passageLabel(passage, language);
    const ownMuted = muted && full.startsWith(muted) ? muted : "";
    items.push({
      ...base,
      book: passage.book,
      viability: "valid",
      errorNow: false,
      passage,
      label: passage.kind === "book" ? bookName(passage.book, language) : full.slice(ownMuted.length),
      muted: passage.kind === "book" ? "" : ownMuted,
      completeName: passage.kind !== "book" || namesMatch(source, passage.book),
      problem: null,
      sameBookAsPrevious:
        previous?.passage?.book === passage.book || (inheritsFrom !== null && previous?.book === passage.book),
    });
  });
  const passages = items.flatMap((item) => (item.passage ? [item.passage] : []));
  return { items, language, passages, route: routeFor(passages, language, siteLanguage) };
}

export function looksLikeReference(query: LookupQuery, text: string): boolean {
  return /\d/.test(text) || query.items.some((item) => item.viability !== "dead");
}

const completionTail = /(?:[;,]\s*|^)([0-9]?\s?[A-Za-zÀ-ÿ]{2,})$/;

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s/g, "");
}

export function bookCompletion(text: string, siteLanguage: NameLanguage): string {
  const typed = completionTail.exec(text)?.[1];
  if (!typed) return "";
  const key = fold(typed);
  for (const book of bibleBooks) {
    if (book.section === "deuterocanon") continue;
    const name = book.names[siteLanguage].replace(/\s/g, "");
    const folded = fold(name);
    if (folded.startsWith(key) && folded.length > key.length) return name.slice(key.length);
  }
  return "";
}

function partStarts(text: string, items: LookupItem[]): number[] {
  let position = 0;
  return items.map((item) => {
    const at = text.indexOf(item.source, position);
    if (at < 0) return -1;
    position = at + item.source.length;
    return at;
  });
}

export function partRange(text: string, items: LookupItem[], index: number): [number, number] | null {
  const at = partStarts(text, items)[index];
  const item = items[index];
  if (!item || at === undefined || at < 0) return null;
  return [at, at + item.source.length];
}

export function replacePart(text: string, items: LookupItem[], index: number, replacement: string): string {
  const item = items[index];
  const at = partStarts(text, items)[index];
  if (!item || at === undefined || at < 0) return text;
  return `${text.slice(0, at)}${replacement}${text.slice(at + item.source.length)}`;
}

export function fixPart(text: string, items: LookupItem[], index: number): string {
  const problem = items[index]?.problem;
  const replacement = items[index]?.inherited ? problem?.suggestionOwn : problem?.suggestion;
  return replacement ? replacePart(text, items, index, replacement.replace(nb, " ")) : text;
}

export function removePart(items: LookupItem[], index: number): string {
  return items
    .flatMap((item, position) => {
      if (position === index) return [];
      const afterRemoved = position === index + 1 && item.inherited !== null;
      return [afterRemoved ? item.full.trim() : item.source.trim()];
    })
    .join("; ");
}
