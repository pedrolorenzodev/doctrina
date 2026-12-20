import { useState, useSyncExternalStore } from "react";
import { getNotes, noNotes, setNotes, subscribeNotes } from "@/lib/note-store";
import { folderIdsOf, setNoteFolders, type Folder } from "@doctrina/core/folders";
import {
  createNote,
  draftOf,
  notesAtVerse,
  removeNote,
  sameChapter,
  saveNoteText,
  type Note,
  type NoteDraft,
} from "@doctrina/core/notes";

type Options = {
  translationId: string;
  book: string;
  chapter: number;
  removedMessage: string;
  showUndo: (message: string, restore: () => void) => void;
};

const currentTime = () => Date.now();

export type Editing = { draft: NoteDraft; noteId: string | null; session: number; folderIds: string[] };

export function useChapterNotes({ translationId, book, chapter, removedMessage, showUndo }: Options) {
  const notes = useSyncExternalStore(subscribeNotes, getNotes, () => noNotes);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [sessions, setSessions] = useState(0);
  const key = { book, chapter };

  const save = (text: string) => {
    if (!editing) return;
    const list = getNotes();
    const now = currentTime();
    if (editing.noteId === null) {
      if (text.trim() === "") return;
      const id = crypto.randomUUID();
      const created = createNote(editing.draft, { ...key, translationId }, text, now, id);
      setNotes([...list, editing.folderIds.length > 0 ? { ...created, folderIds: editing.folderIds } : created]);
      setEditing((current) => (current?.session === editing.session ? { ...current, noteId: id } : current));
      return;
    }
    if (text.trim() === "") {
      setNotes(removeNote(list, editing.noteId));
      showUndo(removedMessage, () => setNotes(list));
      setEditing((current) => (current?.session === editing.session ? { ...current, noteId: null } : current));
      return;
    }
    setNotes(saveNoteText(list, editing.noteId, text, now));
  };

  const ofChapter = notes
    .filter((note) => sameChapter(note, key))
    .sort((a, b) => (a.verse ?? -1) - (b.verse ?? -1) || a.createdAt - b.createdAt);
  const source = ofChapter.find((note) => note.scope === "source") ?? null;

  const saveSource = (text: string) => {
    const list = getNotes();
    const now = currentTime();
    const existing = list.find((note) => sameChapter(note, key) && note.scope === "source");
    if (!existing) {
      if (text.trim() === "") return;
      const created: Note = {
        id: crypto.randomUUID(),
        scope: "source",
        translationId,
        book,
        chapter,
        verse: null,
        verseTo: null,
        from: null,
        to: null,
        quote: null,
        text,
        createdAt: now,
        updatedAt: now,
      };
      setNotes([...list, created]);
      return;
    }
    if (text.trim() === "") {
      setNotes(removeNote(list, existing.id));
      showUndo(removedMessage, () => setNotes(list));
      return;
    }
    setNotes(saveNoteText(list, existing.id, text, now));
  };

  return {
    ofChapter,
    source,
    saveSource,
    removeSource: () => {
      const list = getNotes();
      const existing = list.find((note) => sameChapter(note, key) && note.scope === "source");
      if (!existing) return;
      setNotes(removeNote(list, existing.id));
      showUndo(removedMessage, () => setNotes(list));
    },
    editing,
    at: (verse: number): Note[] => notesAtVerse(notes, key, verse),
    openNew: (draft: NoteDraft) => {
      setSessions((count) => count + 1);
      setEditing({ draft, noteId: null, session: sessions + 1, folderIds: [] });
    },
    openExisting: (note: Note) => {
      const draft = draftOf(note);
      if (!draft) return;
      setSessions((count) => count + 1);
      setEditing({ draft, noteId: note.id, session: sessions + 1, folderIds: [] });
    },
    close: () => setEditing(null),
    save,
    remove: (id: string) => {
      const list = getNotes();
      setNotes(removeNote(list, id));
      showUndo(removedMessage, () => setNotes(list));
      setEditing(null);
    },
    current: editing?.noteId ? (notes.find((note) => note.id === editing.noteId) ?? null) : null,
    folderIdsOf: (folders: Folder[]): string[] => {
      if (!editing) return [];
      const saved = editing.noteId ? notes.find((note) => note.id === editing.noteId) : undefined;
      return saved ? folderIdsOf(saved, folders) : editing.folderIds;
    },
    setFolderIds: (folderIds: string[]) => {
      if (!editing) return;
      if (editing.noteId) {
        setNotes(setNoteFolders(getNotes(), editing.noteId, folderIds));
        return;
      }
      setEditing((current) => (current?.session === editing.session ? { ...current, folderIds } : current));
    },
  };
}
