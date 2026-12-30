import { useMemo, useSyncExternalStore } from "react";
import { placeOfVerseId, type VersePlace } from "@/content/verse-search/verse-place";

const storageKey = "doctrina-search-recents";
const limit = 4;
const listeners = new Set<() => void>();
let fallback = "";

function read(): string {
  try {
    return localStorage.getItem(storageKey) ?? fallback;
  } catch {
    return fallback;
  }
}

function store(value: string): boolean {
  try {
    localStorage.setItem(storageKey, value);
    return true;
  } catch {
    return false;
  }
}

function write(value: string) {
  fallback = value;
  store(value);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

export function useRecentIds(): string[] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => (raw ? raw.split("\n") : []), [raw]);
}

export function rememberResult(id: string) {
  const kept = read()
    .split("\n")
    .filter((known) => known !== "" && known !== id);
  write([id, ...kept].slice(0, limit).join("\n"));
}

export const lookupPrefix = "lookup:";

export function rememberLookup(query: string) {
  rememberResult(`${lookupPrefix}${query}`);
}

export const versePrefix = "verse:";

export type RecentVerse = VersePlace & { printed: string };

const labelMark = "=";

export function rememberVerse(id: string, printed: string) {
  rememberResult(`${versePrefix}${id}${labelMark}${printed}`);
}

export function recentVerseOf(saved: string): RecentVerse | null {
  if (!saved.startsWith(versePrefix)) return null;
  const [id = "", printed] = saved.slice(versePrefix.length).split(labelMark);
  const place = placeOfVerseId(id);
  return place ? { ...place, printed: printed || `${place.chapter}:${place.verse}` } : null;
}
