"use client";

import { useState, useSyncExternalStore } from "react";
import { createFolder } from "@doctrina/core/folders";
import { FolderMenu } from "@/components/folder-menu";
import { getFolders, noFolders, setFolders, subscribeFolders } from "@/lib/folder-store";

export type FolderPickerText = {
  folder: string;
  folderMenu: string;
  noFolder: string;
  newFolder: string;
  newFolderName: string;
  create: string;
};

type FolderPickerProps = {
  text: FolderPickerText;
  value: (folders: ReturnType<typeof getFolders>) => string[];
  onChange: (folderIds: string[]) => void;
};

const none = "none";

const newId = () => crypto.randomUUID();

const currentTime = () => Date.now();

export function FolderPicker({ text, value, onChange }: FolderPickerProps) {
  const folders = useSyncExternalStore(subscribeFolders, getFolders, () => noFolders);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [closing, setClosing] = useState(false);
  const chosen = value(folders);
  const names = chosen.map((id) => folders.find((folder) => folder.id === id)?.name ?? "").filter(Boolean);
  const close = () => setClosing(true);
  return (
    <div data-folder-picker="" className="mt-4 mb-5 font-ui">
      <p className="m-0 mb-1.5 text-note-meta text-ink-3">{text.folder}</p>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={anchor !== null && !closing}
        onClick={(event) => {
          if (anchor) return close();
          setClosing(false);
          setAnchor(event.currentTarget);
        }}
        className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-6 border border-rule bg-card px-2.5 text-picker-option leading-natural text-ink transition-colors duration-150 ease-standard hover:bg-hover motion-reduce:transition-none pointer-coarse:min-h-11"
      >
        <span>{names.length > 0 ? names.join(", ") : text.noFolder}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {anchor ? (
        <FolderMenu
          anchor={anchor}
          mode="radio"
          options={[
            { id: none, name: text.noFolder },
            ...folders.map((folder) => ({ id: folder.id, name: folder.name })),
          ]}
          checked={chosen.length > 0 ? chosen : [none]}
          closing={closing}
          text={{
            label: text.folderMenu,
            newFolder: text.newFolder,
            newFolderName: text.newFolderName,
            create: text.create,
          }}
          onPick={(id) => {
            onChange(id === none ? [] : [id]);
            close();
          }}
          onCreate={(name) => {
            const folder = createFolder(name, currentTime(), newId());
            setFolders([...getFolders(), folder]);
            onChange([folder.id]);
            close();
          }}
          onDismiss={(refocus) => {
            if (refocus) anchor.focus({ preventScroll: true });
            close();
          }}
          onClosed={() => {
            setAnchor(null);
            setClosing(false);
          }}
        />
      ) : null}
    </div>
  );
}
