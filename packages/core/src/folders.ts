import type { Note } from "@doctrina/core/notes";

export type Folder = { id: string; name: string; createdAt: number };

export const folderNameLimit = 40;

export function isFolder(value: unknown): value is Folder {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    item.name.trim() !== "" &&
    typeof item.createdAt === "number"
  );
}

export function folderIdsOf(note: Note, folders: Folder[]): string[] {
  const raw: unknown = note.folderIds;
  if (!Array.isArray(raw)) return [];
  const known = new Set(folders.map((folder) => folder.id));
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && known.has(id)))];
}

export function createFolder(name: string, now: number, id: string): Folder {
  return { id, name: name.trim().slice(0, folderNameLimit), createdAt: now };
}

export function setNoteFolders(list: Note[], noteId: string, folderIds: string[]): Note[] {
  return list.map((note) => (note.id === noteId ? { ...note, folderIds: [...new Set(folderIds)] } : note));
}

export function toggleNoteFolder(list: Note[], noteId: string, folderId: string, folders: Folder[]): Note[] {
  const note = list.find((entry) => entry.id === noteId);
  if (!note) return list;
  const current = folderIdsOf(note, folders);
  const next = current.includes(folderId) ? current.filter((id) => id !== folderId) : [...current, folderId];
  return setNoteFolders(list, noteId, next);
}
