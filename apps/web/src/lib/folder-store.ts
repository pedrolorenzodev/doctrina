import { isFolder, type Folder } from "@doctrina/core/folders";

export const foldersStorageKey = "doctrina-folders";

export const noFolders: Folder[] = [];

let cache: Folder[] | null = null;

const listeners = new Set<() => void>();

function load(): Folder[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(foldersStorageKey) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isFolder) : [];
  } catch {
    return [];
  }
}

const emit = () => listeners.forEach((listener) => listener());

const onStorage = (event: StorageEvent) => {
  if (event.key !== foldersStorageKey) return;
  cache = null;
  emit();
};

export function subscribeFolders(listener: () => void): () => void {
  if (listeners.size === 0) addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) removeEventListener("storage", onStorage);
  };
}

export function getFolders(): Folder[] {
  cache ??= load();
  return cache;
}

export function setFolders(next: Folder[]): void {
  cache = next;
  try {
    localStorage.setItem(foldersStorageKey, JSON.stringify(next));
  } catch {
    cache = next;
  }
  emit();
}
