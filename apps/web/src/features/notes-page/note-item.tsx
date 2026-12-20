"use client";

import { useRef } from "react";
import type { Folder } from "@doctrina/core/folders";
import type { HighlightColor } from "@doctrina/core/highlights";
import { NoteField } from "@/features/notes-page/note-field";
import type { NoteEntry } from "@/features/notes-page/page-items";
import { VerseMarks } from "@/features/notes-page/verse-marks";

export type ItemText = {
  open: string;
  deleteNote: string;
  addToFolder: string;
  addToFolderOf: string;
  edit: string;
  editNote: string;
  saved: string;
};

type NoteItemProps = {
  entry: NoteEntry;
  folders: Folder[];
  chosen: HighlightColor[];
  text: ItemText;
  date: string;
  menuOpen: boolean;
  onOpen: () => void;
  onFolder: (id: string) => void;
  onFolders: (anchor: HTMLElement) => void;
  onSave: (text: string) => void;
  onDelete: () => void;
  onEditStart: () => void;
  onEditEnd: (text: string) => void;
};

export const rowClassName =
  "relative flex flex-col gap-0.75 rounded-4 px-1.5 py-3 transition-colors duration-150 ease-standard hover:bg-hover motion-reduce:transition-none *:not-data-hit:pointer-events-none *:not-data-hit:relative";

export const hitClassName =
  "absolute inset-0 cursor-pointer rounded-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

export const lineClassName = "flex justify-between gap-3 text-note-line text-ink-3";

export const leadClassName = "inline-flex min-w-0 flex-wrap items-baseline gap-x-2";

export const actClassName =
  "pointer-events-auto inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-5 px-2 text-note-meta text-ink-3 transition-colors duration-150 ease-standard outline-none hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-expanded:text-ink motion-reduce:transition-none pointer-coarse:min-h-11";

export function PenIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={size === 15 ? "relative top-px flex-none self-center text-ink-3" : "flex-none"}
    >
      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

export function NoteItem({
  entry,
  folders,
  chosen,
  text,
  date,
  menuOpen,
  onOpen,
  onFolder,
  onFolders,
  onSave,
  onDelete,
  onEditStart,
  onEditEnd,
}: NoteItemProps) {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const box = (
    <NoteField
      ref={(element) => {
        field.current = element;
      }}
      text={entry.note.text}
      label={text.editNote}
      savedLabel={text.saved}
      onSave={onSave}
      onFocus={onEditStart}
      onLeave={onEditEnd}
    />
  );
  const edit = () => {
    const element = field.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    element.setSelectionRange(element.value.length, element.value.length);
  };
  return (
    <div data-note-item={entry.id} className={rowClassName}>
      <button
        type="button"
        data-hit=""
        onClick={onOpen}
        aria-label={text.open.replace("{place}", entry.place)}
        className={hitClassName}
      />
      <span className={lineClassName}>
        <span className={leadClassName}>
          <PenIcon />
          <span className="text-cite">{entry.place}</span>
          <span className="text-ui-2xs text-ink-3 tabular-nums">{entry.translation}</span>
        </span>
        <span className="date-mark flex-none tabular-nums">{date}</span>
      </span>
      {entry.units.length > 0 ? (
        <div className="note-pair mt-1">
          <p className="m-0 font-body text-item-verse font-light text-ink-3">
            <VerseMarks units={entry.units} chosen={chosen} />
          </p>
          {box}
        </div>
      ) : (
        <div className="mt-1">{box}</div>
      )}
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-note-meta text-ink-3">
        {entry.folderIds.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onFolder(id)}
            className="pointer-events-auto inline-flex min-h-6 cursor-pointer items-center rounded-5 px-1.5 text-note-meta text-ink-2 underline decoration-rule-2 underline-offset-3 transition-colors duration-150 ease-standard outline-none hover:bg-hover hover:text-ink hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none pointer-coarse:min-h-11"
          >
            {folders.find((folder) => folder.id === id)?.name}
          </button>
        ))}
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={text.addToFolderOf.replace("{place}", entry.place).replace("{translation}", entry.translation)}
          onClick={(event) => onFolders(event.currentTarget)}
          className={actClassName}
        >
          <FolderIcon />
          <span>{text.addToFolder}</span>
        </button>
        <button type="button" onClick={edit} className={actClassName}>
          <PenIcon size={14} />
          <span>{text.edit}</span>
        </button>
        <button type="button" onClick={onDelete} className={actClassName}>
          <TrashIcon />
          <span>{text.deleteNote}</span>
        </button>
      </span>
    </div>
  );
}
