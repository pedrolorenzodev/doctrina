"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import { usePlaceBefore } from "@/lib/last-place";
import { loadedSearchIndex, loadSearchIndex } from "@/features/shell/search-index-client";
import {
  rememberLookup,
  rememberResult,
  rememberVerse,
  useRecentIds,
  versePrefix,
} from "@/features/shell/search-recents";
import { arriveResults, changeResults, justShifted } from "@/features/shell/result-motion";
import { meaningQuery, sectionOrder, wordsQuery } from "@/features/shell/result-order";
import { openInReader } from "@/features/shell/open-verse";
import { useLookupChips } from "@/features/shell/use-lookup-chips";
import { usePatientEnter } from "@/features/shell/use-patient-enter";
import { SearchRow } from "@/features/shell/search-row";
import {
  openingMeaningRows,
  openingWordRows,
  restingRows,
  inSection,
  isOption,
  rowId,
  typedRows,
  verseRows,
  type Row,
  type SearchText,
} from "@/features/shell/search-rows";
import { useVerseSearch } from "@/features/shell/use-verse-search";
import { warmVerseSearch } from "@/features/shell/verse-search-client";
import type { VerseSearchText } from "@/content/ui-text/verse-search";
import { placeOfVerseId, printedPlaceOf, readerVerseHref, verseReference } from "@/content/verse-search/verse-place";
import { LookupBlock, type LookupAction } from "@/features/shell/lookup-block";
import { pressKey } from "@/features/shell/lookup-chips";
import { liveMessage, type LookupText } from "@/features/shell/lookup-text";
import { chooseTranslation } from "@/lib/translation-choice";
import { editionForLanguage } from "@/lib/spanish-edition";
import {
  bookCompletion,
  fixPart,
  looksLikeReference,
  lookupQuery,
  partRange,
  removePart,
  type LookupQuery,
} from "@doctrina/core/bible-reference/lookup";
import type { NameLanguage } from "@doctrina/core/bible-reference/names";
import { useSearch } from "@/components/search-provider";
import { trapTab } from "@/lib/focus";
import { enterList } from "@/lib/list-motion";
import { searchEntries, type SearchGroup, type SearchEntry } from "@doctrina/core/search-match";

type SearchDialogProps = {
  text: SearchText;
  verseText: VerseSearchText;
  locale: NameLanguage;
  lookupText: Record<NameLanguage, LookupText>;
};

const matchLimit = 60;

const wordsPace = { kind: "typing", ms: 90 } as const;
const meaningPace = { kind: "pause", ms: 350 } as const;
const slowMs = 600;

const liveDelayMs = 450;
function contentHeight(list: HTMLElement): number {
  const last = list.lastElementChild;
  if (!(last instanceof HTMLElement)) return 0;
  return last.offsetTop + last.offsetHeight + parseFloat(getComputedStyle(list).paddingBottom);
}

function SearchPanel({ text, verseText, locale, lookupText }: SearchDialogProps) {
  const { hide, open, query: initialQuery, indexUrl } = useSearch();
  const [loadedEntries, setEntries] = useState<SearchEntry[] | null>(() => loadedSearchIndex(indexUrl));
  const ready = loadedEntries !== null;
  const [indexFailed, setIndexFailed] = useState(false);
  const entries = useMemo(() => loadedEntries ?? [], [loadedEntries]);
  const router = useRouter();
  const recentIds = useRecentIds();
  const [query, setQuery] = useState(initialQuery);
  const [selection, setSelection] = useState<{ key: string | null; index: number }>({ key: null, index: 0 });
  const list = useRef<HTMLUListElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const [lastClosed, setLastClosed] = useState(false);
  const listBox = useRef<HTMLDivElement>(null);
  const heldHeight = useRef(0);
  const [heldQuery, setHeldQuery] = useState("");
  const [slow, setSlow] = useState(false);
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
  const arrive = useCallback((apply: () => void) => {
    if (list.current && ghosts.current) arriveResults(list.current, ghosts.current, () => flushSync(apply));
    else apply();
  }, []);
  const words = useMemo(() => wordsQuery(lookup, query), [lookup, query]);
  const byWords = useVerseSearch({
    mode: "words",
    query: words,
    locale,
    active: open,
    pace: wordsPace,
    firstRows: verseRows.verses,
    openingRows: openingWordRows,
    animate: arrive,
  });
  const byMeaning = useVerseSearch({
    mode: "meaning",
    query: meaningQuery(words, byWords),
    locale,
    active: open,
    pace: meaningPace,
    firstRows: verseRows.meaning,
    openingRows: openingMeaningRows,
    animate: arrive,
  });
  const found = useMemo(() => searchEntries(entries, query, matchLimit), [entries, query]);
  const order = useMemo(
    () =>
      sectionOrder(
        query,
        found.map((result) => result.entry.title),
      ),
    [query, found],
  );
  const freshRows = typed
    ? typedRows({
        query,
        locale,
        text,
        verseText,
        siteText,
        queryText,
        lookup,
        showLookup,
        found,
        order,
        expanded,
        byWords,
        byMeaning,
      })
    : restingRows({ locale, text, entries, recentIds, place });
  const holding = typed && byWords.pending && !freshRows.some(isOption);
  const heldRows = () => {
    if (heldQuery.trim() === "") return restingRows({ locale, text, entries, recentIds, place });
    return typedRows({
      query: heldQuery,
      locale,
      text,
      verseText,
      siteText,
      queryText,
      lookup,
      showLookup: false,
      found: searchEntries(entries, heldQuery, matchLimit),
      order,
      expanded,
      byWords,
      byMeaning,
    });
  };
  const rows = holding ? heldRows() : freshRows;
  const options: Row[] = rows.filter(isOption);
  const chosenAt = selection.key === null ? -1 : options.findIndex((row) => rowId(row) === selection.key);
  const active = chosenAt >= 0 ? chosenAt : Math.min(selection.index, Math.max(options.length - 1, 0));
  const choose = (row: Row) => {
    cancelEnter();
    setSelection({ key: rowId(row), index: 0 });
  };
  const firstOption = options[0];
  const chosenRow = chosenAt >= 0 ? options[chosenAt] : undefined;
  const untouched = selection.key === null && selection.index === 0;
  const versesMayLead =
    byWords.pending &&
    untouched &&
    !firstOption?.kind.startsWith("lookup") &&
    order.indexOf("verses") < order.indexOf("site");
  const pointsAtOldVerse =
    chosenRow !== undefined &&
    ((byWords.stale && inSection(chosenRow, "verses")) || (byMeaning.stale && inSection(chosenRow, "meaning")));
  const { press: pressEnter, cancel: cancelEnter } = usePatientEnter({
    blocked: typed && (holding || versesMayLead || pointsAtOldVerse || (!ready && !indexFailed && untouched)),
    hopeless: byWords.failed,
    act: (afterWaiting) => {
      if (!afterWaiting || selection.key === null || chosenRow) pick(options[active]);
    },
  });
  const activeRow = options[active];
  const previewed = !typed && activeRow?.kind === "recent-lookup" ? activeRow.query : null;
  const { chips, preview: previewLookup } = useLookupChips({
    shown: showLookup ? lookup : null,
    previewed,
    locale,
    lookupText,
  });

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

  useEffect(() => warmVerseSearch(locale), [locale]);

  useLayoutEffect(() => {
    if (!list.current || !listBox.current) return;
    const natural = contentHeight(list.current);
    heldHeight.current = byWords.pending ? Math.max(natural, heldHeight.current) : natural;
    if (heldHeight.current > natural) listBox.current.style.setProperty("--held-height", `${heldHeight.current}px`);
    else listBox.current.style.removeProperty("--held-height");
  });

  useEffect(() => {
    if (!byWords.pending) return;
    const timer = window.setTimeout(() => setSlow(true), slowMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [byWords.pending]);

  useEffect(() => {
    if (!open) cancelEnter();
  }, [open, cancelEnter]);

  const readyAtMount = useRef(ready);
  const arrivedBesideVerses = useRef(false);
  useEffect(() => {
    if (ready && !readyAtMount.current && !arrivedBesideVerses.current && list.current) enterList(list.current, 0);
  }, [ready]);

  useEffect(() => {
    let current = true;
    loadSearchIndex(indexUrl).then(
      (loaded) => {
        if (!current) return;
        arrivedBesideVerses.current = Boolean(list.current?.querySelector("[data-edition]"));
        if (arrivedBesideVerses.current) arrive(() => setEntries(loaded));
        else setEntries(loaded);
      },
      () => {
        if (current) setIndexFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [indexUrl, arrive]);

  useEffect(() => {
    list.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  function setValue(value: string, caret?: [number, number]) {
    cancelEnter();
    const apply = () => {
      if (!holding) setHeldQuery(query);
      setQuery(value);
      setSelection({ key: null, index: 0 });
      setExpanded([]);
      setLastClosed(false);
    };
    if (list.current && ghosts.current) changeResults(list.current, ghosts.current, () => flushSync(apply));
    else apply();
    requestAnimationFrame(() => {
      const field = input.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      const [from, to] = caret ?? [value.length, value.length];
      field.setSelectionRange(from, to);
    });
  }

  function change(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    cancelEnter();
    setAccepted(null);
    const apply = () => {
      if (!holding) setHeldQuery(query);
      setQuery(value);
      setSelection({ key: null, index: 0 });
      setExpanded([]);
      setLastClosed(false);
    };
    if (list.current && ghosts.current) changeResults(list.current, ghosts.current, () => flushSync(apply));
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
    if (route.kind === "reader") openInReader(route.href, route, router.push);
    else router.push(route.href);
  }

  function readVerse(edition: string, id: string, reference: string, href: string) {
    chooseTranslation(edition);
    hide(false);
    const place = placeOfVerseId(id);
    if (place) rememberVerse(id, printedPlaceOf(locale, place.book, reference));
    if (place) openInReader(href, place, router.push);
    else router.push(href);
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
      const { group } = row;
      const firstNew = { key: null, index: options.indexOf(row) };
      if (group === "verses" || group === "meaning") {
        const keepPlace = () => setSelection((now) => (now.key === null || now.key === rowId(row) ? firstNew : now));
        (group === "verses" ? byWords : byMeaning).showMore(keepPlace);
        return;
      }
      const apply = () => {
        setExpanded((previous) => [...previous, group]);
        setSelection(firstNew);
      };
      if (list.current && ghosts.current) changeResults(list.current, ghosts.current, () => flushSync(apply));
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
    if (row.kind === "recent-verse") {
      const { edition, book, printed } = row.verse;
      const href = readerVerseHref(locale, row.verse);
      if (href) readVerse(edition, row.saved.slice(versePrefix.length), verseReference(locale, book, printed), href);
      return;
    }
    if (row.kind === "verse") {
      const { edition, id, reference, href } = row.verse;
      readVerse(edition, id, reference, href);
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
      const next = options[Math.max(0, Math.min(options.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)))];
      if (next) choose(next);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pressEnter();
    }
  }

  const searching = byWords.pending || byMeaning.pending;
  const total =
    found.length +
    byWords.total +
    rows.filter((row) => row.kind === "verse").length -
    Math.min(byWords.shown, byWords.verses.length);
  const count = total === 1 ? text.countOne : text.countMany.replace("{n}", String(total));
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(typed && !searching ? count : ""), typed ? liveDelayMs : 0);
    return () => clearTimeout(timer);
  }, [typed, searching, count]);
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
        {slow ? (
          <span className="flex-none text-label text-ink-3 transition-opacity duration-200 ease-standard starting:opacity-0 motion-reduce:transition-none">
            {verseText.searching}
          </span>
        ) : null}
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
      <div ref={listBox} className="relative flex min-h-0 flex-1 basis-(--held-height) flex-col">
        <ul
          ref={list}
          id="search-results"
          role="listbox"
          aria-label={text.label}
          data-lenis-prevent
          onClickCapture={(event) => {
            if (justShifted((event.target as Element).closest("[role=option]"))) event.stopPropagation();
          }}
          className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain wrap-anywhere p-1.5 scrollbar-rule"
        >
          {rows.map((row) => {
            const index = options.indexOf(row);
            return (
              <SearchRow
                key={rowId(row)}
                row={row}
                id={`search-result-${index}`}
                selected={index >= 0 && index === active}
                locale={locale}
                lookup={lookup}
                queryText={queryText}
                siteText={siteText}
                moreLabel={text.more}
                onPointer={() => {
                  if (selection.key !== rowId(row)) choose(row);
                }}
                onPick={() => pick(row)}
                onFix={(item) => setValue(fixPart(query, lookup.items, item.index))}
                onEdit={editRecent}
              />
            );
          })}
          {ready &&
          typed &&
          !searching &&
          !byWords.failed &&
          !rows.some((row) => row.kind !== "heading" && !row.kind.startsWith("lookup")) &&
          !rows.some((row) => row.kind === "lookup-open" || row.kind === "lookup-problem") ? (
            <li data-id="none" role="presentation" className="px-3 py-3.5 text-ui-sm text-ink-3">
              {text.none.replace("{query}", query.trim())}
            </li>
          ) : null}
          {byWords.failed ? (
            <li data-id="verses-failed" role="presentation" className="px-3 py-3.5 text-ui-sm text-ink-3">
              {verseText.failed}
            </li>
          ) : null}
          {ready && (!typed || (holding && heldQuery.trim() === "")) && rows.length === 0 ? (
            <li data-id="empty" role="presentation" className="px-3 py-3.5 text-ui-sm text-ink-3">
              {text.empty} {verseText.emptyHint}
            </li>
          ) : null}
        </ul>
        <div ref={ghosts} aria-hidden="true" className="pointer-events-none absolute inset-0 flip-ghosts" />
      </div>
      <p role="status" className="sr-only">
        {announced}
      </p>
      <div className="flex flex-wrap gap-4 border-t border-rule px-3.5 py-2.25 text-ui-2xs leading-normal text-ink-3 pointer-coarse:hidden">
        <span>{text.hints.move}</span>
        <span>{text.hints.open}</span>
        <span>{text.hints.close}</span>
      </div>
    </div>
  );
}

export function SearchDialog({ text, verseText, locale, lookupText }: SearchDialogProps) {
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
        {session > 0 ? (
          <SearchPanel key={session} text={text} verseText={verseText} locale={locale} lookupText={lookupText} />
        ) : null}
      </div>
    </div>
  );
}
