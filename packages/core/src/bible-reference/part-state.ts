import {
  bookNameEntries,
  type BookId,
  lookupBookName,
  nameKey,
  ordinalsToDigits,
} from "@doctrina/core/bible-reference/names";
import {
  bookPrefix,
  contextAfter,
  foldText,
  hasLetters,
  inheritedLocator,
  normalizeLocator,
  type ParsedPart,
  parseReferences,
  type ReferenceContext,
  splitReferenceParts,
} from "@doctrina/core/bible-reference/parse";
import { type ResolvedPart, resolveReferences, type VersesPerChapter } from "@doctrina/core/bible-reference/resolve";

export type PartState = "valid" | "forming" | "dead";

export type CheckedPart = { part: ResolvedPart; state: PartState };

function reachable(typed: number, low: number, high: number, extendable: boolean): boolean {
  if (typed < 1) return false;
  if (!extendable) return typed >= low && typed <= high;
  for (let scale = 1; scale <= 1000; scale *= 10) {
    const from = Math.max(typed * scale, low);
    const to = Math.min((typed + 1) * scale - 1, high);
    if (from <= to) return true;
  }
  return false;
}

function startsAnyName(key: string, book?: BookId): boolean {
  if (key === "") return book === undefined;
  return bookNameEntries().some(([name, entry]) => name.startsWith(key) && (book === undefined || entry.id === book));
}

type Token = { kind: "number"; value: number; last: boolean } | { kind: "mark"; value: ":" | "-" | ","; last: boolean };

function tokenize(locator: string): Token[] | null {
  const tokens: Token[] = [];
  const pattern = /\d+|[:\-,]/gy;
  let match: RegExpExecArray | null;
  let consumed = 0;
  while ((match = pattern.exec(locator)) !== null) {
    consumed = pattern.lastIndex;
    const text = match[0];
    tokens.push(
      /\d/.test(text)
        ? { kind: "number", value: Number(text), last: false }
        : { kind: "mark", value: text as ":" | "-" | ",", last: false },
    );
  }
  if (consumed !== locator.length) return null;
  const tail = tokens[tokens.length - 1];
  if (tail) tail.last = true;
  return tokens;
}

function verseListCanContinue(tokens: Token[], from: number, chapterSize: number): boolean {
  let index = from;
  while (index < tokens.length) {
    const comma = tokens[index];
    if (comma?.kind !== "mark" || comma.value !== ",") return false;
    const first = tokens[index + 1];
    if (!first) return true;
    if (first.kind !== "number" || !reachable(first.value, 1, chapterSize, first.last)) return false;
    const dash = tokens[index + 2];
    if (!dash) return true;
    if (dash.kind === "mark" && dash.value === "-") {
      const end = tokens[index + 3];
      if (!end) return true;
      if (end.kind !== "number" || !reachable(end.value, first.value, chapterSize, end.last)) return false;
      index += 4;
    } else {
      index += 2;
    }
  }
  return true;
}

function locatorCanBecomeValid(locator: string, counts: number[]): boolean {
  const tokens = tokenize(locator);
  if (!tokens) return false;
  const chapters = counts.length;
  const [chapter, afterChapter, verse, afterVerse, next, afterNext, crossVerse] = tokens;
  if (!chapter) return true;
  if (chapter.kind !== "number") return false;
  const singleChapterVerse = chapters === 1 && reachable(chapter.value, 1, counts[0] ?? 0, chapter.last);
  if (!reachable(chapter.value, 1, chapters, chapter.last) && !singleChapterVerse) return false;
  if (!afterChapter) return true;
  if (afterChapter.kind !== "mark") return false;
  if (afterChapter.value === ",") return false;
  if (afterChapter.value === "-") {
    if (!verse) return chapter.value < chapters;
    return (
      tokens.length === 3 && verse.kind === "number" && reachable(verse.value, chapter.value, chapters, verse.last)
    );
  }
  const chapterSize = counts[chapter.value - 1] ?? 0;
  if (!verse) return chapterSize > 0;
  if (verse.kind !== "number" || !reachable(verse.value, 1, chapterSize, verse.last)) return false;
  if (!afterVerse) return true;
  if (afterVerse.kind !== "mark") return false;
  if (afterVerse.value === ",") return verseListCanContinue(tokens, 3, chapterSize);
  if (afterVerse.value === ":") return false;
  if (!next) return true;
  if (next.kind !== "number") return false;
  const asVerse = reachable(next.value, verse.value, chapterSize, next.last);
  const asChapter = reachable(next.value, chapter.value + 1, chapters, next.last);
  if (!afterNext) return asVerse || asChapter;
  if (afterNext.kind !== "mark") return false;
  if (afterNext.value === ",") return asVerse && verseListCanContinue(tokens, 5, chapterSize);
  if (afterNext.value !== ":" || !asChapter) return false;
  if (!crossVerse) return true;
  return (
    tokens.length === 7 &&
    crossVerse.kind === "number" &&
    reachable(crossVerse.value, 1, counts[next.value - 1] ?? 0, crossVerse.last)
  );
}

function namedPartCanBecomeValid(source: string, structure: VersesPerChapter): boolean {
  const folded = ordinalsToDigits(foldText(source));
  const prefix = bookPrefix(folded);
  if (!prefix) return startsAnyName(nameKey(folded));
  const counts = structure[prefix.id];
  if (!counts) return false;
  let locator = folded.slice(prefix.length);
  const repeated = /-\s*([0-9]?\s*\p{L}[\p{L}\s.]*)$/u.exec(locator);
  if (repeated) return startsAnyName(nameKey(ordinalsToDigits(repeated[1] ?? "")), prefix.id);
  const inner = /-\s*([0-9]?\s*\p{L}[\p{L}\s.]*?)\s*(?=\d)/u.exec(locator);
  if (inner) {
    if (lookupBookName(nameKey(ordinalsToDigits(inner[1] ?? "")))?.id !== prefix.id) return false;
    locator = locator.replace(inner[0], "-");
  }
  return locatorCanBecomeValid(normalizeLocator(locator), counts);
}

export function partCanBecomeValid(
  source: string,
  context: ReferenceContext | null,
  structure: VersesPerChapter,
): boolean {
  if (hasLetters(source)) return namedPartCanBecomeValid(source, structure);
  if (startsAnyName(nameKey(source)) && nameKey(source) !== "") return true;
  if (!context) return false;
  const counts = structure[context.book];
  return counts !== undefined && locatorCanBecomeValid(inheritedLocator(source, context).locator, counts);
}

export function checkReferences(text: string, structure: VersesPerChapter): CheckedPart[] {
  const sources = splitReferenceParts(text);
  const parsed: ParsedPart[] = parseReferences(text);
  const resolved = resolveReferences(parsed, structure);
  let context: ReferenceContext | null = null;
  return resolved.map((part, index) => {
    const before = context;
    const parsedPart = parsed[index];
    context = parsedPart && !("error" in parsedPart) ? contextAfter(parsedPart.passage) : null;
    if (!("error" in part)) return { part, state: "valid" };
    const forming = partCanBecomeValid(sources[index]?.source ?? part.source, before, structure);
    return { part, state: forming ? "forming" : "dead" };
  });
}
