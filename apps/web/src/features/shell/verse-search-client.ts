import type { FoundVerse, VerseSearchResponse } from "@doctrina/core/bible-search/response";
import type { Locale } from "@doctrina/core/locale";
import { currentTranslationChoice } from "@/lib/translation-choice";

export type VerseSearchMode = "words" | "meaning";

export type WantedVerses = { key: string; text: string };

export type VerseAnswer = WantedVerses & { total: number; verses: FoundVerse[] };

const queryLimit = 400;
const cachedAnswers = 200;
const answers = new Map<string, VerseAnswer>();

export function wantedVerses(mode: VerseSearchMode, locale: Locale, query: string): WantedVerses {
  const text = query.replace(/\s+/g, " ").trim().slice(0, queryLimit);
  const edition = currentTranslationChoice() ?? "";
  return { key: new URLSearchParams({ q: text, lang: locale, edition, mode }).toString(), text };
}

export function knownAnswer(key: string): VerseAnswer | null {
  return answers.get(key) ?? null;
}

export function rememberAnswer(answer: VerseAnswer) {
  answers.delete(answer.key);
  answers.set(answer.key, answer);
  const oldest = answers.keys().next();
  if (answers.size > cachedAnswers && !oldest.done) answers.delete(oldest.value);
}

export async function requestVerses(
  key: string,
  page: { offset: number; limit: number },
  signal: AbortSignal,
): Promise<{ answer: VerseSearchResponse; reusable: boolean }> {
  const response = await fetch(`/api/verse-search?${key}&offset=${page.offset}&limit=${page.limit}`, { signal });
  if (!response.ok) throw new Error(`verse search ${response.status}`);
  const answer = (await response.json()) as VerseSearchResponse;
  return { answer, reusable: !(response.headers.get("cache-control") ?? "").includes("no-store") };
}

export function warmVerseSearch(locale: Locale) {
  fetch(`/api/verse-search?${new URLSearchParams({ q: "", lang: locale })}`).catch(() => undefined);
}
