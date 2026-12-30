import { useEffect, useRef, useState } from "react";
import type { FoundVerse } from "@doctrina/core/bible-search/response";
import type { Locale } from "@doctrina/core/locale";
import { extendsText, VerseRequests } from "@/features/shell/verse-requests";
import {
  knownAnswer,
  rememberAnswer,
  requestVerses,
  wantedVerses,
  type VerseAnswer,
  type VerseSearchMode,
} from "@/features/shell/verse-search-client";

const nextPage = 20;

type VerseSearchOptions = {
  mode: VerseSearchMode;
  query: string | null | undefined;
  locale: Locale;
  active: boolean;
  pace: { kind: "typing" | "pause"; ms: number };
  firstRows: number;
  openingRows: (verses: FoundVerse[]) => number;
  animate: (apply: () => void) => void;
};

export type VerseGroup = {
  verses: FoundVerse[];
  total: number;
  shown: number;
  pending: boolean;
  stale: boolean;
  failed: boolean;
  loadingMore: boolean;
  showMore: (onShown: () => void) => void;
};

function improves(answer: VerseAnswer, shown: VerseAnswer | null, wantedText: string): boolean {
  if (answer.text === wantedText) return true;
  if (answer.verses.length === 0 || !extendsText(wantedText, answer.text)) return false;
  return !shown || !extendsText(wantedText, shown.text) || shown.text.length < answer.text.length;
}

export function useVerseSearch({
  mode,
  query,
  locale,
  active,
  pace: { kind, ms },
  firstRows,
  openingRows,
  animate,
}: VerseSearchOptions): VerseGroup {
  const undecided = query === undefined;
  const { key, text } = query ? wantedVerses(mode, locale, query) : { key: null, text: "" };
  const [settled, setSettled] = useState<VerseAnswer | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [opened, setOpened] = useState<{ key: string; rows: number } | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const more = useRef<AbortController | null>(null);
  const requests = useRef<VerseRequests | null>(null);
  const known = key === null ? null : knownAnswer(key);
  const current = key === null && !undecided ? null : (known ?? settled);
  if (current !== settled) setSettled(current);
  if (failedKey !== null && failedKey !== key) setFailedKey(null);

  const wantedText = useRef(text);
  useEffect(() => {
    wantedText.current = text;
  }, [text]);

  useEffect(() => {
    const created = new VerseRequests({
      pace: { kind, ms },
      firstPage: firstRows + nextPage,
      onAnswer: (answer) =>
        animate(() => setSettled((shown) => (improves(answer, shown, wantedText.current) ? answer : shown))),
      onFailure: (failed) =>
        animate(() => {
          setSettled(null);
          setFailedKey(failed);
        }),
    });
    requests.current = created;
    return () => created.want(null);
  }, [kind, ms, firstRows, animate]);

  useEffect(() => {
    requests.current?.want(key !== null && active && !knownAnswer(key) ? { key, text } : null);
  }, [key, text, active]);

  useEffect(() => () => more.current?.abort(), [key, active]);

  const rows = current && opened?.key === current.key ? opened.rows : openingRows(current?.verses ?? []);

  const showMore = (onShown: () => void) => {
    if (!current || loadingKey === current.key) return;
    const target = rows + nextPage;
    const reveal = (answer: VerseAnswer) =>
      animate(() => {
        setSettled(answer);
        setOpened({ key: answer.key, rows: target });
        setLoadingKey(null);
        onShown();
      });
    if (current.verses.length >= Math.min(target, current.total)) {
      reveal(current);
      return;
    }
    const controller = new AbortController();
    more.current?.abort();
    more.current = controller;
    setLoadingKey(current.key);
    const release = () => setLoadingKey((loading) => (loading === current.key ? null : loading));
    requestVerses(current.key, { offset: current.verses.length, limit: nextPage }, controller.signal).then(
      ({ answer }) => {
        if (controller.signal.aborted) {
          release();
          return;
        }
        const total = answer.verses.length > 0 ? Math.max(answer.total, current.total) : current.verses.length;
        const grown = { ...current, total, verses: [...current.verses, ...answer.verses] };
        rememberAnswer(grown);
        reveal(grown);
      },
      release,
    );
  };

  const failed = key !== null && failedKey === key;
  return {
    verses: current?.verses ?? [],
    total: current?.total ?? 0,
    shown: rows,
    pending: key !== null && !known && settled?.key !== key && !failed,
    stale: current !== null && current.key !== key,
    failed,
    loadingMore: current !== null && loadingKey === current.key,
    showMore,
  };
}
