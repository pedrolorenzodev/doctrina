"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { placeWhen, usePlaceBefore, type LastPlace } from "@/lib/last-place";
import { loadedSearchIndex, loadSearchIndex } from "@/features/shell/search-index-client";
import { lookupPrefix, rememberLookup, rememberResult, useRecentIds } from "@/features/shell/search-recents";
import { LookupBlock, type LookupAction } from "@/features/shell/lookup-block";
import { pressKey } from "@/features/shell/lookup-chips";
import {
  chipModels,
  liveMessage,
  problemMessage,
  translationName,
  type LookupText,
} from "@/features/shell/lookup-text";
import { chooseTranslation } from "@/lib/translation-choice";
import { editionForLanguage } from "@/lib/spanish-edition";
import { getBibleBook } from "@doctrina/core/bible-books";
import { bibleVerseHref } from "@doctrina/core/bible-routes";
import {
  bookCompletion,
  fixPart,
  looksLikeReference,
  lookupQuery,
  partRange,
  passageLabel,
  removePart,
  type LookupItem,
  type LookupQuery,
} from "@doctrina/core/bible-reference/lookup";
import type { NameLanguage } from "@doctrina/core/bible-reference/names";
import { useSearch } from "@/components/search-provider";
import { trapTab } from "@/lib/focus";
import { enterList, flipList } from "@/lib/list-motion";
import {
  groupOf,
  plainResult,
  searchEntries,
  type SearchGroup,
  type Fragment as TextFragment,
  type SearchEntry,
  type SearchResult,
  type Segment,
} from "@doctrina/core/search-match";

export type SearchText = {
  label: string;
  placeholder: string;
  recents: string;
  resume: string;
  more: string;
  groups: Record<SearchGroup, string>;
  empty: string;
  none: string;
  countOne: string;
  countMany: string;
  escape: string;
  hints: { move: string; open: string; close: string };
};

type SearchDialogProps = {
  text: SearchText;
  locale: NameLanguage;
  lookupText: Record<NameLanguage, LookupText>;
};

const cut = "…";
const shownPerGroup = 3;
const matchLimit = 60;

type Row =
  | { kind: "heading"; key: string; label: string }
  | { kind: "result"; result: SearchResult }
  | { kind: "more"; group: SearchGroup; hidden: number }
  | { kind: "place"; place: LastPlace }
  | { kind: "lookup-open" }
  | { kind: "lookup-verse"; href: string }
  | { kind: "lookup-problem"; item: LookupItem }
  | { kind: "recent-lookup"; query: string; passages: number };

const liveDelayMs = 450;
const optionClassName =
  "cursor-pointer rounded-7 px-3 py-2.5 transition-colors duration-120 ease-standard data-selected:bg-hover";

type ActionRowProps = {
  id: string;
  title: ReactNode;
  aside?: ReactNode;
  line?: ReactNode;
  dataId: string;
  selected: boolean;
  onPointer: () => void;
  onPick: () => void;
};

function ActionRow({ id, title, aside, line, dataId, selected, onPointer, onPick }: ActionRowProps) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-id={dataId}
      data-selected={selected ? "" : undefined}
      onPointerMove={onPointer}
      onClick={onPick}
      className={`group ${optionClassName}`}
    >
      <span className="flex items-baseline justify-between gap-4">
        <span className="block font-head text-search-title text-ink">{title}</span>
        {aside}
      </span>
      {line ? <span className="mt-0.5 block text-label leading-normal text-ink-3">{line}</span> : null}
    </li>
  );
}

function Marked({ segments }: { segments: Segment[] }) {
  return segments.map((segment, index) =>
    segment.marked ? (
      <mark key={index} className="rounded-2 bg-mark px-px text-inherit">
        {segment.text}
      </mark>
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}

function Line({ fragment, quote }: { fragment: TextFragment; quote: boolean }) {
  return (
    <span
      className={`mt-0.75 block ${quote ? "font-head text-search-quote font-light text-ink-2 italic" : "text-search-line text-ink-2"}`}
    >
      {quote ? "«" : null}
      {fragment.cutStart ? cut : null}
      <Marked segments={fragment.segments} />
      {fragment.cutEnd ? cut : null}
      {quote ? "»" : null}
    </span>
  );
}

type RowProps = {
  id: string;
  result: SearchResult;
  selected: boolean;
  onPointer: () => void;
  onPick: () => void;
};

function ResultRow({ id, result, selected, onPointer, onPick }: RowProps) {
  const { entry, line } = result;
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-id={entry.id}
      data-selected={selected ? "" : undefined}
      onPointerMove={onPointer}
      onClick={onPick}
      className="cursor-pointer rounded-7 px-3 py-2.5 transition-colors duration-120 ease-standard data-selected:bg-hover"
    >
      <span className="block font-head text-search-title text-ink">
        <Marked segments={result.title} />
      </span>
      <span className="mt-0.5 flex items-center justify-between gap-4 text-label leading-normal text-ink-3">
        <span className="min-w-0 truncate">
          <Marked segments={result.path} />
        </span>
        {result.date ? (
          <span className="date-mark flex-none tabular-nums">
            <Marked segments={result.date} />
          </span>
        ) : null}
      </span>
      <Line fragment={line} quote={entry.quote} />
    </li>
  );
}

function PlaceRow({
  id,
  place,
  selected,
  onPointer,
  onPick,
}: {
  id: string;
  place: LastPlace;
  selected: boolean;
  onPointer: () => void;
  onPick: () => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-id="place"
      data-selected={selected ? "" : undefined}
      onPointerMove={onPointer}
      onClick={onPick}
      className="cursor-pointer rounded-7 px-3 py-2.5 transition-colors duration-120 ease-standard data-selected:bg-hover"
    >
      <span className="block font-head text-search-title text-ink">{place.title}</span>
      <span className="mt-0.5 block text-label leading-normal text-ink-3">{placeWhen(place.at)}</span>
    </li>
  );
}

function SearchPanel({ text, locale, lookupText }: SearchDialogProps) {
  const { hide, query: initialQuery, indexUrl } = useSearch();
  const [loadedEntries, setEntries] = useState<SearchEntry[] | null>(() => loadedSearchIndex(indexUrl));
  const ready = loadedEntries !== null;
  const entries = useMemo(() => loadedEntries ?? [], [loadedEntries]);
  const router = useRouter();
  const recentIds = useRecentIds();
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const [lastClosed, setLastClosed] = useState(false);
  const [accepted, setAccepted] = useState<{ before: string; added: string } | null>(null);
  const [live, setLive] = useState("");
  const siteText = lookupText[locale];

  const typed = query.trim() !== "";
  const lookup = useMemo(() => lookupQuery(query, locale, lastClosed), [query, locale, lastClosed]);
  const showLookup = typed && looksLikeReference(lookup, query);
  const queryText = lookupText[lookup.language];
  const completion = typed ? bookCompletion(query, locale) : "";
  const here = usePathname();
  const place = usePlaceBefore(here);
  const [expanded, setExpanded] = useState<SearchGroup[]>([]);
  const rows = useMemo<Row[]>(() => {
    if (typed) {
      const lookupRows: Row[] = [];
      if (showLookup) {
        const problems = lookup.items
          .filter((item) => item.errorNow)
          .map((item): Row => ({ kind: "lookup-problem", item }));
        const single = lookup.route?.kind === "reader" ? lookup.route : null;
        if (lookup.route) {
          lookupRows.push({
            kind: "heading",
            key: "lookup",
            label: single ? queryText.read : queryText.passages,
          });
          lookupRows.push({ kind: "lookup-open" });
          const book = single ? getBibleBook(single.book) : undefined;
          if (single && book && single.verse !== null && lookup.passages[0]?.kind === "verses") {
            lookupRows.push({
              kind: "lookup-verse",
              href: bibleVerseHref(locale, book, single.chapter, single.verse),
            });
          }
          lookupRows.push(...problems);
        } else if (problems.length > 0 && /\d/.test(query)) {
          lookupRows.push({ kind: "heading", key: "lookup", label: siteText.read }, ...problems);
        }
      }
      const found = searchEntries(entries, query, matchLimit);
      const order: SearchGroup[] = [];
      for (const result of found) {
        const group = groupOf(result.entry);
        if (!order.includes(group)) order.push(group);
      }
      return [
        ...lookupRows,
        ...order.flatMap((group): Row[] => {
          const own = found.filter((result) => groupOf(result.entry) === group);
          const open = expanded.includes(group);
          const visible = open ? own : own.slice(0, shownPerGroup);
          return [
            { kind: "heading", key: group, label: text.groups[group] },
            ...visible.map((result): Row => ({ kind: "result", result })),
            ...(own.length > visible.length
              ? [{ kind: "more" as const, group, hidden: own.length - visible.length }]
              : []),
          ];
        }),
      ];
    }
    const recent = recentIds.flatMap((id): Row[] => {
      if (id.startsWith(lookupPrefix)) {
        const saved = id.slice(lookupPrefix.length);
        return [{ kind: "recent-lookup", query: saved, passages: lookupQuery(saved, locale).passages.length }];
      }
      const entry = entries.find((candidate) => candidate.id === id);
      return entry ? [{ kind: "result", result: plainResult(entry) }] : [];
    });
    const resume: Row[] = place
      ? [
          { kind: "heading", key: "resume", label: text.resume },
          { kind: "place", place },
        ]
      : [];
    return [
      ...resume,
      ...(recent.length > 0 ? [{ kind: "heading" as const, key: "recents", label: text.recents }] : []),
      ...recent,
    ];
  }, [typed, entries, query, recentIds, place, expanded, text, showLookup, lookup, queryText, siteText, locale]);
  const options = rows.filter((row) => row.kind !== "heading" && row.kind !== "lookup-problem");
  const active = Math.min(selected, Math.max(options.length - 1, 0));
  const activeRow = options[active];
  const previewed = !typed && activeRow?.kind === "recent-lookup" ? activeRow.query : null;
  const previewLookup = useMemo(() => (previewed ? lookupQuery(previewed, locale) : null), [previewed, locale]);
  const chips = useMemo(() => {
    if (previewLookup) return chipModels(previewLookup, lookupText[previewLookup.language]);
    return showLookup ? chipModels(lookup, queryText) : null;
  }, [previewLookup, lookupText, showLookup, lookup, queryText]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setLive(showLookup ? liveMessage(lookup, queryText) : ""),
      showLookup ? liveDelayMs : 0,
    );
    return () => clearTimeout(timer);
  }, [showLookup, lookup, queryText]);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    if (list.current) enterList(list.current, 0);
  }, []);

  const readyAtMount = useRef(ready);
  useEffect(() => {
    if (ready && !readyAtMount.current && list.current) enterList(list.current, 0);
  }, [ready]);

  const submitWhenReady = useRef(false);
  useEffect(() => {
    if (!ready || !submitWhenReady.current) return;
    submitWhenReady.current = false;
    pick(options[active]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    let current = true;
    loadSearchIndex(indexUrl).then(
      (loaded) => {
        if (current) setEntries(loaded);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [indexUrl]);

  useEffect(() => {
    list.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  const setValue = useCallback((value: string, caret?: [number, number]) => {
    const apply = () => {
      setQuery(value);
      setSelected(0);
      setExpanded([]);
      setLastClosed(false);
    };
    if (list.current && ghosts.current) flipList(list.current, ghosts.current, () => flushSync(apply));
    else apply();
    requestAnimationFrame(() => {
      const field = input.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      const [from, to] = caret ?? [value.length, value.length];
      field.setSelectionRange(from, to);
    });
  }, []);

  function change(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    if (value.trim() === "") submitWhenReady.current = false;
    setAccepted(null);
    const apply = () => {
      setQuery(value);
      setSelected(0);
      setExpanded([]);
      setLastClosed(false);
    };
    if (list.current && ghosts.current) flipList(list.current, ghosts.current, () => flushSync(apply));
    else apply();
  }

  function acceptCompletion(): boolean {
    if (!completion) return false;
    pressKey(block.current, "tab");
    setAccepted({ before: query, added: completion });
    const value = `${query}${completion}`;
    setQuery(value);
    setLastClosed(false);
    requestAnimationFrame(() => input.current?.setSelectionRange(value.length, value.length));
    return true;
  }

  function openLookup(found: LookupQuery, saved: string) {
    const route = found.route;
    if (!route) return;
    chooseTranslation(editionForLanguage(route.translation, found.language));
    rememberLookup(saved.trim());
    hide(false);
    const target = new URL(route.href, location.origin);
    if (target.pathname === location.pathname && target.search === location.search) {
      if (target.hash) location.hash = target.hash;
      else scrollTo({ top: 0 });
      return;
    }
    router.push(route.href);
  }

  function editRecent(saved: string) {
    pressKey(block.current, "tab");
    setAccepted(null);
    setValue(saved);
  }

  function blockAction({ act, index }: LookupAction) {
    if (act === "open") {
      pressKey(block.current, "open");
      pick(options[active]);
    } else if (act === "tab") {
      if (typed) acceptCompletion();
      else if (previewed) editRecent(previewed);
    } else if (act === "remove") {
      setAccepted(null);
      setValue(removePart(lookup.items, index));
    } else if (act === "select") {
      const range = partRange(query, lookup.items, index);
      if (range) input.current?.setSelectionRange(range[0], range[1]);
      input.current?.focus({ preventScroll: true });
    }
  }

  function pick(row: Row | undefined) {
    if (!row || row.kind === "heading") return;
    if (row.kind === "more") {
      const apply = () => setExpanded((previous) => [...previous, row.group]);
      if (list.current && ghosts.current) flipList(list.current, ghosts.current, () => flushSync(apply));
      else apply();
      return;
    }
    if (row.kind === "place") {
      hide(false);
      router.push(row.place.href);
      return;
    }
    if (row.kind === "lookup-problem") return;
    if (row.kind === "lookup-open") {
      openLookup(lookup, query);
      return;
    }
    if (row.kind === "lookup-verse") {
      if (lookup.route) chooseTranslation(editionForLanguage(lookup.route.translation, lookup.language));
      rememberLookup(query.trim());
      hide(false);
      router.push(row.href);
      return;
    }
    if (row.kind === "recent-lookup") {
      openLookup(lookupQuery(row.query, locale), row.query);
      return;
    }
    rememberResult(row.result.entry.id);
    hide(false);
    router.push(row.result.entry.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const fromField = event.target === input.current;
    if (event.key === "Tab" && fromField && !event.shiftKey) {
      if (typed && completion) {
        event.preventDefault();
        acceptCompletion();
        return;
      }
      if (previewed) {
        event.preventDefault();
        editRecent(previewed);
        return;
      }
    }
    if (
      event.key === "ArrowRight" &&
      fromField &&
      completion &&
      input.current?.selectionStart === query.length &&
      input.current.selectionEnd === query.length
    ) {
      event.preventDefault();
      acceptCompletion();
      return;
    }
    if (panel.current) trapTab(event.nativeEvent, panel.current);
    if (event.key === "Enter") {
      pressKey(block.current, "open");
      if (typed) setLastClosed(true);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setSelected(Math.max(0, Math.min(options.length - 1, active + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!ready && typed) submitWhenReady.current = true;
      else pick(options[active]);
    }
  }

  const total = typed ? searchEntries(entries, query, matchLimit).length : 0;
  const count = total === 1 ? text.countOne : text.countMany.replace("{n}", String(total));
  return (
    <div ref={panel} onKeyDown={onKeyDown} className="flex min-h-0 flex-1 flex-col">
      <label className="flex items-center gap-2.5 border-b border-rule px-3.5 text-ink-3">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="sr-only">{text.label}</span>
        <span className="lookup-field">
          <span className="lk-ghost" aria-hidden="true">
            {accepted ? (
              <>
                <span>{accepted.before}</span>
                <b key={accepted.before} className="lk-accepted">
                  {accepted.added}
                </b>
              </>
            ) : (
              <>
                {query}
                <b>{completion}</b>
              </>
            )}
          </span>
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={options.length > 0 ? `search-result-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            data-bare-focus
            value={query}
            onChange={change}
            onBlur={() => {
              if (typed) setLastClosed(true);
            }}
            onFocus={() => setLastClosed(false)}
            placeholder={text.placeholder}
            className="h-13 min-w-0 flex-1 border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-3"
          />
        </span>
        <kbd className="rounded-4 border border-rule px-1.5 py-px font-ui text-micro-lg text-ink-3 max-sm:hidden">
          {text.escape}
        </kbd>
      </label>
      <LookupBlock
        blockRef={block}
        chips={chips}
        preview={previewLookup !== null}
        canOpen={previewLookup ? previewLookup.passages.length > 0 : lookup.passages.length > 0}
        canTab={previewLookup ? true : completion !== ""}
        tabMode={previewLookup ? "edit" : "complete"}
        live={live}
        text={siteText}
        onAction={blockAction}
      />
      <div className="relative flex min-h-0 flex-1 flex-col">
        <ul
          ref={list}
          id="search-results"
          role="listbox"
          aria-label={text.label}
          data-lenis-prevent
          className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain p-1.5 scrollbar-rule"
        >
          {rows.map((row) => {
            if (row.kind === "heading") {
              return (
                <li
                  key={`heading-${row.key}`}
                  data-id={`heading-${row.key}`}
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-label font-medium text-ink-3 not-first:mt-1"
                >
                  {row.label}
                </li>
              );
            }
            if (row.kind === "lookup-problem") {
              const fix = row.item.problem?.suggestion;
              return (
                <li
                  key={`problem-${row.item.index}`}
                  data-id={`problem-${row.item.index}`}
                  role="presentation"
                  className="px-3 pt-1.5 pb-2 font-ui text-search-line text-ink-3"
                >
                  {problemMessage(row.item, lookup, queryText)}
                  {fix ? (
                    <>
                      {` ${queryText.tryFix} `}
                      <button
                        type="button"
                        className="lookup-fix"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setValue(fixPart(query, lookup.items, row.item.index))}
                      >
                        {fix}
                      </button>
                    </>
                  ) : null}
                </li>
              );
            }
            const index = options.indexOf(row);
            const id = `search-result-${index}`;
            const isActive = index === active;
            const pointer = () => setSelected(index);
            if (row.kind === "lookup-open") {
              const single = lookup.passages.length === 1 && lookup.route?.kind === "reader";
              const translation = translationName(editionForLanguage(lookup.route?.translation ?? "", lookup.language));
              const first = lookup.passages[0];
              return single && first ? (
                <ActionRow
                  key="lookup-open"
                  id={id}
                  dataId="lookup-open"
                  selected={isActive}
                  onPointer={pointer}
                  onPick={() => pick(row)}
                  title={queryText.openOne.replace("{r}", passageLabel(first, lookup.language))}
                  aside={
                    <kbd className="rounded-4 border border-rule px-1.5 py-px font-ui text-micro-lg text-ink-3">
                      {queryText.enterKey}
                    </kbd>
                  }
                  line={translation}
                />
              ) : (
                <ActionRow
                  key="lookup-open"
                  id={id}
                  dataId="lookup-open"
                  selected={isActive}
                  onPointer={pointer}
                  onPick={() => pick(row)}
                  title={queryText.readMany.replace("{n}", String(lookup.passages.length))}
                  aside={<span className="text-label text-ink-3">{translation}</span>}
                  line={lookup.passages.map((passage) => passageLabel(passage, lookup.language)).join(", ")}
                />
              );
            }
            if (row.kind === "lookup-verse") {
              return (
                <ActionRow
                  key="lookup-verse"
                  id={id}
                  dataId="lookup-verse"
                  selected={isActive}
                  onPointer={pointer}
                  onPick={() => pick(row)}
                  title={queryText.verse}
                />
              );
            }
            if (row.kind === "recent-lookup") {
              return (
                <ActionRow
                  key={`lookup-${row.query}`}
                  id={id}
                  dataId={`recent-lookup-${row.query}`}
                  selected={isActive}
                  onPointer={pointer}
                  onPick={() => pick(row)}
                  title={row.query}
                  aside={
                    <span className="flex items-center gap-1.5">
                      <span className="text-label text-ink-3">
                        {row.passages === 1
                          ? siteText.onePassage
                          : siteText.manyPassages.replace("{n}", String(row.passages))}
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        className="lookup-recent-edit"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => {
                          event.stopPropagation();
                          editRecent(row.query);
                        }}
                      >
                        {siteText.edit}
                      </button>
                    </span>
                  }
                />
              );
            }
            if (row.kind === "result") {
              return (
                <ResultRow
                  key={row.result.entry.id}
                  id={id}
                  result={row.result}
                  selected={isActive}
                  onPointer={() => setSelected(index)}
                  onPick={() => pick(row)}
                />
              );
            }
            if (row.kind === "place") {
              return (
                <PlaceRow
                  key="place"
                  id={id}
                  place={row.place}
                  selected={isActive}
                  onPointer={() => setSelected(index)}
                  onPick={() => pick(row)}
                />
              );
            }
            return (
              <li
                key={`more-${row.group}`}
                id={id}
                role="option"
                aria-selected={isActive}
                data-id={`more-${row.group}`}
                data-selected={isActive ? "" : undefined}
                onPointerMove={() => setSelected(index)}
                onClick={() => pick(row)}
                className="cursor-pointer rounded-7 px-3 py-2 text-label font-medium text-ink-3 transition-colors duration-120 ease-standard data-selected:bg-hover data-selected:text-ink"
              >
                {text.more.replace("{n}", String(row.hidden))}
              </li>
            );
          })}
          {ready &&
          typed &&
          !rows.some((row) => row.kind !== "heading" && !row.kind.startsWith("lookup")) &&
          !rows.some((row) => row.kind === "lookup-open" || row.kind === "lookup-problem") ? (
            <li data-id="none" role="presentation" className="px-3 py-3.5 text-ui-sm text-ink-3">
              {text.none.replace("{query}", query.trim())}
            </li>
          ) : null}
          {ready && !typed && rows.length === 0 ? (
            <li data-id="empty" role="presentation" className="px-3 py-3.5 text-ui-sm text-ink-3">
              {text.empty}
            </li>
          ) : null}
        </ul>
        <div ref={ghosts} aria-hidden="true" className="pointer-events-none absolute inset-0 flip-ghosts" />
      </div>
      <p role="status" className="sr-only">
        {typed ? count : ""}
      </p>
      <div className="flex flex-wrap gap-4 border-t border-rule px-3.5 py-2.25 text-ui-2xs leading-normal text-ink-3 pointer-coarse:hidden">
        <span>{text.hints.move}</span>
        <span>{text.hints.open}</span>
        <span>{text.hints.close}</span>
      </div>
    </div>
  );
}

export function SearchDialog({ text, locale, lookupText }: SearchDialogProps) {
  const { open, session, hide } = useSearch();
  return (
    <div
      data-open={open || undefined}
      data-lenis-prevent
      onClick={(event) => {
        if (event.target === event.currentTarget) hide();
      }}
      className="pointer-events-none invisible fixed inset-0 z-90 flex items-start justify-center search-layout bg-scrim opacity-0 overlay-motion data-open:pointer-events-auto data-open:visible data-open:opacity-100"
    >
      <div
        role={open ? "dialog" : undefined}
        aria-modal={open ? "true" : undefined}
        aria-label={open ? text.label : undefined}
        data-search-dialog
        data-open={open || undefined}
        className="texture-layer relative flex w-full max-w-155 search-max-height translate-y-1.5 flex-col overflow-hidden rounded-10 border border-rule-2 bg-panel text-ink shadow-search transition-transform duration-200 ease-standard data-open:translate-y-0"
      >
        {session > 0 ? <SearchPanel key={session} text={text} locale={locale} lookupText={lookupText} /> : null}
      </div>
    </div>
  );
}
