"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { getBibleBook } from "@doctrina/core/bible-books";
import { bibleChapterHref } from "@doctrina/core/bible-routes";
import { createFolder, folderIdsOf, folderNameLimit, setNoteFolders, toggleNoteFolder } from "@doctrina/core/folders";
import { highlightColors, type HighlightColor } from "@doctrina/core/highlights";
import type { Locale } from "@doctrina/core/locale";
import { removeNote, saveNoteText } from "@doctrina/core/notes";
import { DeleteDialog, deleteExcerpt, type DeleteDialogText } from "@/components/delete-dialog";
import { FolderMenu } from "@/components/folder-menu";
import { UndoBar } from "@/components/undo-bar";
import { SegmentedFilter } from "@/components/ui/segmented-filter";
import { divisionAnchor } from "@/content/routes";
import type { UiText } from "@/content/ui-text/types";
import { HighlightItem } from "@/features/notes-page/highlight-item";
import { NoteItem } from "@/features/notes-page/note-item";
import {
  bookGroupName,
  buildEntries,
  folderCount,
  isBibleBook,
  visibleRows,
  type FolderFilter,
  type PageEntry,
  type PageFilters,
  type TextLookup,
} from "@/features/notes-page/page-items";
import { isSettled, textLookup, useItemTexts, workOf, type Need } from "@/features/notes-page/use-item-texts";
import { chooseFatherEdition } from "@/lib/father-edition-choice";
import { getFolders, noFolders, setFolders, subscribeFolders } from "@/lib/folder-store";
import { getHighlights, noHighlights, subscribeHighlights } from "@/lib/highlight-store";
import { flipList } from "@/lib/list-motion";
import { getNotes, noNotes, setNotes, subscribeNotes } from "@/lib/note-store";
import { chooseTranslation } from "@/lib/translation-choice";
import { subscribeNever } from "@/lib/tree-carry";
import { useUndo } from "@/lib/use-undo";

export type NotesPageText = UiText["notesPage"];

type NotesPageProps = {
  locale: Locale;
  text: NotesPageText;
  deleteText: DeleteDialogText;
  colorNames: Record<HighlightColor, string>;
};

type Menu =
  | { kind: "checklist"; noteId: string; anchor: HTMLElement }
  | { kind: "new"; anchor: HTMLElement }
  | { kind: "folder"; folderId: string; anchor: HTMLElement };

type Deleting = { kind: "note"; id: string } | { kind: "folder"; id: string };

const deleteFolderOption = "delete";

const newId = () => crypto.randomUUID();

const currentTime = () => Date.now();

const slashKey = "/";

const pickClassName =
  "inline-flex min-h-8.5 cursor-pointer items-center gap-1.5 rounded-6 border border-rule px-2.5 text-btn leading-natural text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink motion-reduce:transition-none pointer-coarse:min-h-11";

const chipClassName =
  "inline-flex min-h-8.5 flex-none cursor-pointer items-center gap-1.5 rounded-6 border border-rule px-2.5 text-btn leading-natural whitespace-nowrap text-ink-2 transition duration-150 ease-standard hover:bg-hover hover:text-ink aria-pressed:border-transparent aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-ink aria-pressed:inset-ring aria-pressed:inset-ring-rule-2 motion-reduce:transition-none pointer-coarse:min-h-11";

const moreClassName =
  "-ml-2.5 mt-2 min-h-10 cursor-pointer rounded-6 px-2.5 text-btn font-medium text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink pointer-coarse:min-h-11";

const filtersAt: PageFilters = { tab: "all", folder: "all", query: "", colors: [], sort: "book" };

function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M7 2v10M2 7h10" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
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
  );
}

export function NotesPage({ locale, text, deleteText, colorNames }: NotesPageProps) {
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const notes = useSyncExternalStore(subscribeNotes, getNotes, () => noNotes);
  const highlights = useSyncExternalStore(subscribeHighlights, getHighlights, () => noHighlights);
  const folders = useSyncExternalStore(subscribeFolders, getFolders, () => noFolders);
  const [filters, setFilters] = useState<PageFilters>(filtersAt);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [menuClosing, setMenuClosing] = useState(false);
  const [frozenAt, setFrozenAt] = useState<Map<string, number>>(new Map());
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const undo = useUndo();
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const chipGhosts = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const needs = useMemo<Need[]>(
    () =>
      [...notes, ...highlights]
        .map((item) => ({
          book: item.book,
          chapter: item.chapter,
          verse: item.verse ?? 0,
          order: getBibleBook(item.book)?.ordinal ?? Number.MAX_SAFE_INTEGER,
        }))
        .sort((a, b) => a.order - b.order || a.chapter - b.chapter || a.verse - b.verse),
    [notes, highlights],
  );
  const texts = useItemTexts(locale, needs);

  const lookup: TextLookup = useMemo(
    () => ({
      unit: textLookup.unit,
      abbreviation: textLookup.abbreviation,
      bookName: (book) => getBibleBook(book)?.names[locale] ?? textLookup.bookName(book),
      groupName: (book) => bookGroupName(book, locale, textLookup.bookName),
    }),
    [locale],
  );

  const entries = useMemo(() => {
    const settled = (item: { book: string; chapter: number; verse: number | null }) =>
      isSettled({ book: item.book, chapter: item.chapter, verse: item.verse ?? 0 });
    return buildEntries(notes.filter(settled), highlights.filter(settled), folders, lookup, locale);
  }, [notes, highlights, folders, lookup, locale, texts.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const { rows, count } = visibleRows(entries, filters, folders, lookup.groupName, frozenAt);
  const dateLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }),
    [locale],
  );

  useEffect(() => {
    if (!hydrated) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]")) return;
      if (!field.current) return;
      event.preventDefault();
      field.current.focus();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [hydrated]);

  const change = (mutate: () => void, withChips = false) => {
    const run = () => flushSync(mutate);
    const inner =
      withChips && chips.current && chipGhosts.current ? () => flipList(chips.current!, chipGhosts.current!, run) : run;
    if (list.current && ghosts.current) flipList(list.current, ghosts.current, inner);
    else inner();
  };

  const setFilter = (next: Partial<PageFilters>) => change(() => setFilters((current) => ({ ...current, ...next })));

  const closeMenu = () => setMenuClosing(true);

  const newFolder = (name: string) => {
    const folder = createFolder(name, currentTime(), newId());
    setFolders([...getFolders(), folder]);
    return folder.id;
  };

  const open = (entry: PageEntry) => {
    if (isBibleBook(entry.book)) {
      const book = getBibleBook(entry.book)!;
      chooseTranslation(entry.translationId);
      const to = entry.kind === "highlight" ? entry.verseTo : (entry.note.verseTo ?? entry.verse);
      const hash =
        entry.kind === "note" && entry.note.verse === null
          ? ""
          : to > entry.verse
            ? `#v-${entry.verse}-${to}`
            : `#v-${entry.verse}`;
      router.push(`${bibleChapterHref(locale, book, entry.chapter)}${hash}`);
      return;
    }
    const work = workOf(entry.book);
    if (!work?.href) return;
    const edition = work.editions.get(entry.translationId);
    if (edition) chooseFatherEdition(edition.view);
    const locator = work.units.get(`${entry.translationId}|${entry.verse}`)?.locator;
    router.push(`${work.href}${locator && entry.verse > 0 ? `#${divisionAnchor(locator)}` : ""}`);
  };

  const saveText = (id: string, value: string) => setNotes(saveNoteText(getNotes(), id, value, currentTime()));

  const leaveText = (id: string, value: string) => {
    setFrozenAt((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
    if (value.trim() !== "") return;
    const before = getNotes();
    change(() => setNotes(removeNote(before, id)), true);
    undo.show(text.removed, () => change(() => setNotes(before), true));
  };

  const focusAfter = (id: string) => {
    const next = list.current?.querySelector<HTMLElement>(`li[data-id="${id}"]`)?.nextElementSibling;
    const target = next?.querySelector<HTMLElement>("[data-hit]") ?? field.current;
    return () => target?.focus({ preventScroll: true });
  };

  const deleteNote = (id: string) => {
    const note = getNotes().find((entry) => entry.id === id);
    if (!note) return;
    const refocus = focusAfter(id);
    change(() => setNotes(removeNote(getNotes(), id)), true);
    refocus();
    undo.show(text.removed, () => change(() => setNotes([...getNotes(), note]), true));
  };

  const deleteFolder = (id: string) => {
    const folder = getFolders().find((entry) => entry.id === id);
    if (!folder) return;
    const holders = new Set(
      getNotes()
        .filter((note) => folderIdsOf(note, getFolders()).includes(id))
        .map((note) => note.id),
    );
    change(() => {
      const left = getFolders().filter((entry) => entry.id !== id);
      setNotes(
        getNotes().map((note) =>
          holders.has(note.id)
            ? { ...note, folderIds: folderIdsOf(note, getFolders()).filter((one) => one !== id) }
            : note,
        ),
      );
      setFolders(left);
      setFilters((current) => (current.folder === id ? { ...current, folder: "all" } : current));
    }, true);
    field.current?.focus({ preventScroll: true });
    undo.show(text.folderDeleted, () =>
      change(() => {
        const restored = [...getFolders(), folder].sort((a, b) => a.createdAt - b.createdAt);
        setFolders(restored);
        setNotes(
          getNotes().map((note) =>
            holders.has(note.id) ? { ...note, folderIds: [...folderIdsOf(note, restored), id] } : note,
          ),
        );
      }, true),
    );
  };

  const renameFolder = (id: string, name: string) =>
    change(
      () =>
        setFolders(
          getFolders().map((folder) =>
            folder.id === id ? { ...folder, name: name.slice(0, folderNameLimit) } : folder,
          ),
        ),
      true,
    );

  const startEdit = (entry: PageEntry) =>
    setFrozenAt((current) => (current.has(entry.id) ? current : new Map(current).set(entry.id, entry.at)));

  if (!hydrated || (notes.length === 0 && highlights.length === 0))
    return (
      <div className={`mt-5.5 ${hydrated ? "" : "invisible my-notes-empty:visible"}`}>
        <div data-notes-empty="" className="mt-7 max-w-col">
          <p className="m-0 mb-2.5 font-body text-notes-empty font-light text-ink-2">{text.emptyTitle}</p>
          <p className="m-0 mb-2.5 font-body text-notes-empty font-light text-ink-2">{text.emptyText}</p>
          <Link
            href={bibleChapterHref(locale, getBibleBook("John")!, 6)}
            className="inline-flex min-h-10.5 items-center rounded-7 border border-rule-2 bg-card px-4 text-ui-sm font-medium text-ink no-underline transition-colors duration-150 ease-standard hover:border-ink hover:bg-hover pointer-coarse:min-h-11"
          >
            {text.emptyAction}
          </Link>
        </div>
      </div>
    );

  if (!texts.ready) return <div className="mt-5.5" aria-busy="true" />;

  const filtering = filters.query !== "" || filters.folder !== "all" || filters.colors.length > 0;
  const folderRows: { id: FolderFilter; name: string }[] = [
    { id: "all", name: text.allFolders },
    ...folders.map((folder) => ({ id: folder.id, name: folder.name })),
    { id: "none", name: text.noFolder },
  ];
  const menuNote = menu?.kind === "checklist" ? entries.notes.find((entry) => entry.id === menu.noteId) : undefined;
  const menuFolder = menu?.kind === "folder" ? folders.find((folder) => folder.id === menu.folderId) : undefined;
  const deletingNote = deleting?.kind === "note" ? entries.notes.find((entry) => entry.id === deleting.id) : undefined;
  const deletingFolder = deleting?.kind === "folder" ? folders.find((folder) => folder.id === deleting.id) : undefined;
  const keptLine = (count: number) =>
    count === 0 ? text.folderEmpty : count === 1 ? text.folderKeepsOne : text.folderKeeps.replace("{n}", String(count));

  return (
    <div className="mt-5.5">
      <SegmentedFilter
        flush
        label={text.tabs}
        value={filters.tab}
        onChange={(id) => setFilter({ tab: id === "notes" ? "notes" : id === "highlights" ? "highlights" : "all" })}
        options={[
          { id: "all", label: text.all, count: notes.length + highlights.length },
          { id: "notes", label: text.notes, count: notes.length },
          { id: "highlights", label: text.highlights, count: highlights.length },
        ]}
      />
      <div className="mt-5.5 mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <label className="group/field flex min-h-10 max-w-85 shrink grow basis-55 items-center gap-2 rounded-6 border border-rule bg-card px-2.5 text-ink-3">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
            className="flex-none origin-center transition-icon-focus group-focus-within/field:scale-125 group-focus-within/field:text-ink"
          >
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" strokeLinecap="round" />
          </svg>
          <input
            ref={field}
            type="text"
            value={filters.query}
            onChange={(event) => setFilter({ query: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || filters.query === "" || menu) return;
              event.stopPropagation();
              setFilter({ query: "" });
            }}
            aria-label={text.search}
            aria-keyshortcuts="/"
            placeholder={text.searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            data-bare-focus=""
            className="h-9.5 min-w-0 flex-1 border-0 bg-transparent text-picker-option leading-natural text-ink outline-none placeholder:text-ink-3"
          />
          <kbd className="flex-none rounded-4 border border-rule px-1.5 py-px font-ui text-ui-2xs leading-natural text-ink-3">
            {slashKey}
          </kbd>
        </label>
        <span role="group" aria-label={text.colors} className="-ml-1.5 inline-flex">
          {highlightColors.map((color) => (
            <button
              key={color}
              type="button"
              aria-pressed={filters.colors.includes(color)}
              aria-label={text.onlyColor.replace("{color}", colorNames[color])}
              onClick={() =>
                setFilter({
                  colors: filters.colors.includes(color)
                    ? filters.colors.filter((one) => one !== color)
                    : [...filters.colors, color],
                })
              }
              className="group/dot inline-grid size-8 cursor-pointer place-items-center rounded-6 transition-colors duration-150 ease-standard hover:bg-hover pointer-coarse:size-11"
            >
              <i
                className={`size-3 rounded-full shadow-swatch group-aria-pressed/dot:shadow-swatch-current ${dotClassName[color]}`}
              />
            </button>
          ))}
        </span>
        <button
          type="button"
          data-pick-sort=""
          onClick={() => setFilter({ sort: filters.sort === "book" ? "recent" : "book" })}
          className={pickClassName}
        >
          {text.sort}{" "}
          <span className="font-medium text-ink">{filters.sort === "recent" ? text.sortRecent : text.sortBook}</span>
        </button>
      </div>
      <p role="status" className="mt-2 mb-0 min-h-4.5 text-label leading-natural text-ink-3 tabular-nums">
        {filtering
          ? text.status.replace("{n}", String(count)).replace("{total}", String(notes.length + highlights.length))
          : ""}
      </p>
      <div className="relative mt-1">
        <div
          ref={chips}
          role="group"
          aria-label={text.folders}
          data-lenis-prevent=""
          className="fade-right no-scrollbar flex gap-1.5 overflow-x-auto pt-0.5 pb-1.5"
        >
          {folderRows.map((row) => {
            const pressed = filters.folder === row.id;
            const own = pressed && row.id !== "all" && row.id !== "none";
            const open = menu?.kind === "folder" && menu.folderId === row.id && !menuClosing;
            return (
              <button
                key={row.id}
                type="button"
                data-id={`f-${row.id}`}
                aria-pressed={pressed}
                aria-haspopup={own ? "menu" : undefined}
                aria-expanded={own ? open : undefined}
                title={own ? text.folderActions.replace("{name}", row.name) : undefined}
                onClick={(event) => {
                  if (!own) return setFilter({ folder: row.id });
                  if (menu?.kind === "folder") return closeMenu();
                  setMenuClosing(false);
                  setMenu({ kind: "folder", folderId: row.id, anchor: event.currentTarget });
                }}
                className={chipClassName}
              >
                {row.name}
                <span className="text-ui-2xs font-normal text-ink-3">{folderCount(entries.notes, row.id)}</span>
                {own ? <ChevronIcon /> : null}
              </button>
            );
          })}
          <button
            type="button"
            data-id="f-new"
            aria-label={text.newFolder}
            aria-haspopup="menu"
            aria-expanded={menu?.kind === "new" && !menuClosing}
            onClick={(event) => {
              if (menu?.kind === "new") return closeMenu();
              setMenuClosing(false);
              setMenu({ kind: "new", anchor: event.currentTarget });
            }}
            className={chipClassName}
          >
            <PlusIcon />
            {text.newChip}
          </button>
        </div>
        <div ref={chipGhosts} aria-hidden="true" className="pointer-events-none absolute inset-0 flip-ghosts" />
      </div>
      <div className="relative flow-root">
        <ul ref={list} data-notes-list="" className="m-0 mt-3.5 list-none border-b border-rule p-0">
          {rows.length === 0 && filtering ? (
            <li data-id="none-found" className="px-1.5 py-3.5">
              <p className="m-0 mb-1 text-ui-sm text-ink-2">
                {filters.query ? text.noMatch.replace("{query}", filters.query.trim()) : text.noMatchFilters}
              </p>
              <button
                type="button"
                onClick={() => change(() => setFilters({ ...filters, query: "", colors: [], folder: "all" }))}
                className={moreClassName}
              >
                {text.clear}
              </button>
            </li>
          ) : null}
          {rows.map((row) =>
            row.kind === "group" ? (
              <li
                key={row.id}
                data-id={row.id}
                data-group=""
                className="pt-4.5 pb-1.5 text-label leading-natural font-medium text-ink-3"
              >
                {row.label}
              </li>
            ) : (
              <li key={row.entry.id} data-id={row.entry.id} className="border-t border-rule">
                {row.entry.kind === "note" ? (
                  <NoteItem
                    entry={row.entry}
                    folders={folders}
                    chosen={filters.colors}
                    text={text}
                    date={dateLabel.format(row.entry.at)}
                    menuOpen={menu?.kind === "checklist" && menu.noteId === row.entry.id && !menuClosing}
                    onOpen={() => open(row.entry)}
                    onFolder={(id) => setFilter({ folder: id })}
                    onFolders={(anchor) => {
                      if (menu?.kind === "checklist" && menu.noteId === row.entry.id) return closeMenu();
                      setMenuClosing(false);
                      setMenu({ kind: "checklist", noteId: row.entry.id, anchor });
                    }}
                    onSave={(value) => saveText(row.entry.id, value)}
                    onDelete={() => setDeleting({ kind: "note", id: row.entry.id })}
                    onEditStart={() => startEdit(row.entry)}
                    onEditEnd={(value) => leaveText(row.entry.id, value)}
                  />
                ) : (
                  <HighlightItem
                    entry={row.entry}
                    chosen={filters.colors}
                    openLabel={text.open.replace("{place}", row.entry.place)}
                    colorsLabel={text.colorsOf.replace(
                      "{colors}",
                      row.entry.colors.map((color) => colorNames[color]).join(", "),
                    )}
                    date={dateLabel.format(row.entry.at)}
                    onOpen={() => open(row.entry)}
                  />
                )}
              </li>
            ),
          )}
        </ul>
        <div ref={ghosts} aria-hidden="true" className="pointer-events-none absolute inset-0 flip-ghosts" />
      </div>
      <p className="mt-4 mb-0 text-note-meta text-ink-3">{text.footer}</p>
      {menu ? (
        <FolderMenu
          key={menu.kind === "checklist" ? menu.noteId : menu.kind === "folder" ? `folder-${menu.folderId}` : "new"}
          anchor={menu.anchor}
          mode={menu.kind === "checklist" ? "checklist" : menu.kind === "folder" ? "actions" : "radio"}
          {...(menu.kind === "folder" ? { initialName: menuFolder?.name ?? "" } : {})}
          options={
            menu.kind === "folder"
              ? [{ id: deleteFolderOption, name: text.deleteFolder }]
              : folders.map((folder) => ({ id: folder.id, name: folder.name }))
          }
          checked={
            menu.kind === "checklist" ? (menuNote?.folderIds ?? []) : menu.kind === "folder" ? [] : [filters.folder]
          }
          closing={menuClosing}
          text={
            menu.kind === "folder"
              ? {
                  title: text.folderTitle,
                  label: text.folderActions.replace("{name}", menuFolder?.name ?? ""),
                  newFolder: menuFolder?.name ?? "",
                  newFolderName: text.renameLabel,
                  create: text.rename,
                }
              : {
                  ...(menu.kind === "checklist" ? { title: text.checklistTitle } : {}),
                  label: menu.kind === "checklist" ? text.checklistLabel : text.folders,
                  newFolder: text.newFolder,
                  newFolderName: text.newFolderName,
                  create: text.create,
                }
          }
          onPick={(id) => {
            if (menu.kind === "folder") {
              closeMenu();
              setDeleting({ kind: "folder", id: menu.folderId });
              return;
            }
            if (menu.kind === "checklist") {
              change(() => setNotes(toggleNoteFolder(getNotes(), menu.noteId, id, getFolders())), true);
              return;
            }
            setFilter({ folder: id });
            closeMenu();
          }}
          onCreate={(name) => {
            if (menu.kind === "folder") {
              renameFolder(menu.folderId, name);
              closeMenu();
              menu.anchor.focus({ preventScroll: true });
              return;
            }
            if (menu.kind === "checklist") {
              const note = entries.notes.find((entry) => entry.id === menu.noteId);
              change(() => {
                const id = newFolder(name);
                setNotes(setNoteFolders(getNotes(), menu.noteId, [...(note?.folderIds ?? []), id]));
              }, true);
              return;
            }
            change(() => {
              const id = newFolder(name);
              setFilters((current) => ({ ...current, folder: id }));
            }, true);
            closeMenu();
          }}
          onDismiss={(refocus) => {
            if (refocus) menu.anchor.focus({ preventScroll: true });
            closeMenu();
          }}
          onClosed={() => {
            setMenu(null);
            setMenuClosing(false);
          }}
        />
      ) : null}
      {deletingNote || deletingFolder ? (
        <DeleteDialog
          place={deletingNote ? deletingNote.place : (deletingFolder?.name ?? "")}
          excerpt={
            deletingNote
              ? deleteExcerpt(deletingNote.note.text)
              : keptLine(folderCount(entries.notes, deletingFolder?.id ?? ""))
          }
          text={deletingNote ? deleteText : { ...deleteText, titleRest: text.folderDialogRest }}
          onCancel={() => {
            const chip = deletingFolder
              ? chips.current?.querySelector<HTMLElement>(`[data-id="f-${deletingFolder.id}"]`)
              : null;
            setDeleting(null);
            requestAnimationFrame(() => chip?.focus({ preventScroll: true }));
          }}
          onConfirm={() => {
            setDeleting(null);
            if (deletingNote) deleteNote(deletingNote.id);
            else if (deletingFolder) deleteFolder(deletingFolder.id);
          }}
        />
      ) : null}
      <UndoBar
        open={undo.undo?.open ?? false}
        message={undo.undo?.message ?? ""}
        token={undo.undo?.token ?? 0}
        actionLabel={text.undo}
        onAction={() => {
          undo.undo?.restore();
          undo.expire();
        }}
        onExpire={undo.expire}
      />
    </div>
  );
}

const dotClassName: Record<HighlightColor, string> = {
  yellow: "bg-hls-yellow",
  green: "bg-hls-green",
  sky: "bg-hls-sky",
  pink: "bg-hls-pink",
  orange: "bg-hls-orange",
};
