import { useSyncExternalStore } from "react";

export type OpenCommentary = { chapter: string; id: number } | null;

let current: OpenCommentary = null;
const listeners = new Set<() => void>();

export function getOpenCommentary(): OpenCommentary {
  return current;
}

export function setOpenCommentary(next: OpenCommentary): void {
  if (current?.chapter === next?.chapter && current?.id === next?.id) return;
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeOpenCommentary(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOpenCommentary(chapter: string): number | null {
  return useSyncExternalStore(
    subscribeOpenCommentary,
    () => (current?.chapter === chapter ? current.id : null),
    () => null,
  );
}
