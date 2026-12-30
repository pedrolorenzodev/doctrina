import type { FoundVerse } from "@doctrina/core/bible-search/response";
import type { LookupQuery } from "@doctrina/core/bible-reference/lookup";
import { parseQuery } from "@doctrina/core/bible-search/parse-query";
import { fold } from "@doctrina/core/search-match";

export type ResultSection = "lookup" | "site" | "verses" | "meaning";

const shortestSearch = 2;

function wholeWords(text: string): string[] {
  return fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function namesATitle(query: string, titles: string[]): boolean {
  const typed = wholeWords(query);
  if (typed.length === 0) return false;
  return titles.some((title) => {
    const words = new Set(wholeWords(title));
    return typed.every((word) => words.has(word));
  });
}

export function sectionOrder(query: string, siteTitles: string[]): ResultSection[] {
  return namesATitle(query, siteTitles)
    ? ["lookup", "site", "verses", "meaning"]
    : ["lookup", "verses", "site", "meaning"];
}

export function isPureReference(lookup: LookupQuery, query: string): boolean {
  if (!/\d/.test(query) || lookup.items.length === 0) return false;
  const onlyBookNames = lookup.items.every((item) => item.passage?.kind === "book");
  return !onlyBookNames && lookup.items.every((item) => item.book !== null || item.viability !== "dead");
}

export function wordsQuery(lookup: LookupQuery, query: string): string | null {
  const typed = query.trim();
  return typed.length < shortestSearch || isPureReference(lookup, typed) ? null : typed;
}

type WordResults = { verses: FoundVerse[]; pending: boolean; stale: boolean; failed: boolean };

const wordsForCertainty = 4;

export function meaningQuery(words: string | null, results: WordResults): string | null | undefined {
  if (words === null || wholeWords(words).length < 2) return null;
  const { phraseCount, bookHint } = parseQuery(words);
  if (phraseCount > 0) return null;
  if (results.failed) return null;
  if (results.pending || results.stale) return undefined;
  const [first] = results.verses;
  if (!first) return words;
  if (bookHint || first.quality === "phrase") return null;
  return first.quality === "all" && wholeWords(words).length >= wordsForCertainty ? null : words;
}

const placeOf = (verse: FoundVerse) => verse.id.slice(verse.id.indexOf(":") + 1);

export function withoutShown(verses: FoundVerse[], shown: FoundVerse[]): FoundVerse[] {
  const places = new Set(shown.map(placeOf));
  return verses.filter((verse) => !places.has(placeOf(verse)));
}

export function verseRowKeys(prefix: string, verses: FoundVerse[]): string[] {
  const used = new Set<string>();
  return verses.map((verse) => {
    const place = `${prefix}-${placeOf(verse)}`;
    const key = used.has(place) ? `${prefix}-${verse.id}` : place;
    used.add(key);
    return key;
  });
}
