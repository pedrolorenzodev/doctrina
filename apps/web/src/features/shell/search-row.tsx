import type { ReactNode } from "react";
import { passageLabel, type LookupItem, type LookupQuery } from "@doctrina/core/bible-reference/lookup";
import type { Locale } from "@doctrina/core/locale";
import type { SearchResult } from "@doctrina/core/search-match";
import { verseReference } from "@/content/verse-search/verse-place";
import { problemMessage, translationName, type LookupText } from "@/features/shell/lookup-text";
import { Line, Marked } from "@/features/shell/result-line";
import type { Row } from "@/features/shell/search-rows";
import { VerseRow } from "@/features/shell/verse-row";
import { placeWhen, type LastPlace } from "@/lib/last-place";
import { editionForLanguage } from "@/lib/spanish-edition";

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

type SearchRowProps = {
  row: Row;
  id: string;
  selected: boolean;
  locale: Locale;
  lookup: LookupQuery;
  queryText: LookupText;
  siteText: LookupText;
  moreLabel: string;
  onPointer: () => void;
  onPick: () => void;
  onFix: (item: LookupItem) => void;
  onEdit: (query: string) => void;
};

export function SearchRow({
  row,
  id,
  selected,
  locale,
  lookup,
  queryText,
  siteText,
  moreLabel,
  onPointer,
  onPick,
  onFix,
  onEdit,
}: SearchRowProps) {
  if (row.kind === "heading") {
    return (
      <li
        data-id={`heading-${row.key}`}
        role="presentation"
        className="flex items-baseline justify-between gap-4 px-3 pt-2 pb-1 text-label font-medium text-ink-3 not-first:mt-1"
      >
        {row.label}
        {row.aside ? <span className="font-normal tabular-nums">{row.aside}</span> : null}
      </li>
    );
  }
  if (row.kind === "lookup-problem") {
    const fix = row.item.problem?.suggestion;
    return (
      <li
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
              onClick={() => onFix(row.item)}
            >
              {fix}
            </button>
          </>
        ) : null}
      </li>
    );
  }
  if (row.kind === "lookup-open") {
    const single = lookup.passages.length === 1 && lookup.route?.kind === "reader";
    const translation = translationName(editionForLanguage(lookup.route?.translation ?? "", lookup.language));
    const first = lookup.passages[0];
    return single && first ? (
      <ActionRow
        id={id}
        dataId="lookup-open"
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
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
        id={id}
        dataId="lookup-open"
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
        title={queryText.readMany.replace("{n}", String(lookup.passages.length))}
        aside={<span className="text-label text-ink-3">{translation}</span>}
        line={lookup.passages.map((passage) => passageLabel(passage, lookup.language)).join(", ")}
      />
    );
  }
  if (row.kind === "lookup-verse") {
    return (
      <ActionRow
        id={id}
        dataId="lookup-verse"
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
        title={queryText.verse}
      />
    );
  }
  if (row.kind === "recent-lookup") {
    return (
      <ActionRow
        id={id}
        dataId={`recent-lookup-${row.query}`}
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
        title={row.query}
        aside={
          <span className="flex items-center gap-1.5">
            <span className="text-label text-ink-3">
              {row.passages === 1 ? siteText.onePassage : siteText.manyPassages.replace("{n}", String(row.passages))}
            </span>
            <button
              type="button"
              tabIndex={-1}
              className="lookup-recent-edit"
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                event.stopPropagation();
                onEdit(row.query);
              }}
            >
              {siteText.edit}
            </button>
          </span>
        }
      />
    );
  }
  if (row.kind === "recent-verse") {
    const { edition, book, printed } = row.verse;
    return (
      <ActionRow
        id={id}
        dataId={row.saved}
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
        title={verseReference(locale, book, printed)}
        line={translationName(edition)}
      />
    );
  }
  if (row.kind === "verse") {
    return (
      <VerseRow
        id={id}
        dataId={row.key}
        verse={row.verse}
        locale={locale}
        selected={selected}
        onPointer={onPointer}
        onPick={onPick}
      />
    );
  }
  if (row.kind === "result") {
    return <ResultRow id={id} result={row.result} selected={selected} onPointer={onPointer} onPick={onPick} />;
  }
  if (row.kind === "place") {
    return <PlaceRow id={id} place={row.place} selected={selected} onPointer={onPointer} onPick={onPick} />;
  }
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-id={`more-${row.group}`}
      data-selected={selected ? "" : undefined}
      aria-busy={row.busy || undefined}
      onPointerMove={onPointer}
      onClick={onPick}
      className="cursor-pointer content-center rounded-7 px-3 py-2 text-label font-medium pointer-coarse:min-h-11 text-ink-3 transition-colors duration-120 ease-standard data-selected:bg-hover data-selected:text-ink"
    >
      {moreLabel.replace("{n}", String(row.hidden))}
    </li>
  );
}
