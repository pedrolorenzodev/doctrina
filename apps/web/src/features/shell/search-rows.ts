import type { FoundVerse } from "@doctrina/core/bible-search/response";
import { getBibleBook } from "@doctrina/core/bible-books";
import { lookupQuery, type LookupItem, type LookupQuery } from "@doctrina/core/bible-reference/lookup";
import { bibleVerseHref } from "@doctrina/core/bible-routes";
import type { Locale } from "@doctrina/core/locale";
import {
  groupOf,
  plainResult,
  type SearchEntry,
  type SearchGroup,
  type SearchResult,
} from "@doctrina/core/search-match";
import type { VerseSearchText } from "@/content/ui-text/verse-search";
import type { LookupText } from "@/features/shell/lookup-text";
import type { LastPlace } from "@/lib/last-place";
import { verseRowKeys, withoutShown, type ResultSection } from "@/features/shell/result-order";
import { lookupPrefix, recentVerseOf, versePrefix, type RecentVerse } from "@/features/shell/search-recents";
import type { VerseGroup } from "@/features/shell/use-verse-search";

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

const shownPerGroup = 3;

export type Row =
  | { kind: "heading"; key: string; label: string; aside?: string }
  | { kind: "result"; result: SearchResult }
  | { kind: "verse"; key: string; verse: FoundVerse }
  | { kind: "more"; group: SearchGroup | VerseSection; hidden: number; busy?: boolean }
  | { kind: "place"; place: LastPlace }
  | { kind: "lookup-open" }
  | { kind: "lookup-verse"; href: string }
  | { kind: "lookup-problem"; item: LookupItem }
  | { kind: "recent-lookup"; query: string; passages: number }
  | { kind: "recent-verse"; saved: string; verse: RecentVerse };

export type VerseSection = "verses" | "meaning";

export const verseRows = { verses: 5, weakVerses: 2, meaning: 3, step: 20 };
export function rowId(row: Row): string {
  switch (row.kind) {
    case "heading":
      return `heading-${row.key}`;
    case "result":
      return row.result.entry.id;
    case "verse":
      return row.key;
    case "more":
      return `more-${row.group}`;
    case "lookup-problem":
      return `problem-${row.item.index}`;
    case "recent-lookup":
      return `recent-lookup-${row.query}`;
    case "recent-verse":
      return row.saved;
    default:
      return row.kind;
  }
}

export function isOption(row: Row): boolean {
  return row.kind !== "heading" && row.kind !== "lookup-problem";
}

export function inSection(row: Row, section: VerseSection): boolean {
  return row.kind === "more" ? row.group === section : row.kind === "verse" && row.key.startsWith(`${section}-`);
}

function verseSection(
  section: VerseSection,
  group: VerseGroup,
  verses: FoundVerse[],
  heading: { label: string; aside?: string },
): Row[] {
  const visible = verses.slice(0, group.shown);
  if (visible.length === 0) return [];
  const keys = verseRowKeys(section, visible);
  const hidden = verses.length - visible.length + Math.max(0, group.total - group.verses.length);
  return [
    { kind: "heading", key: section, ...heading },
    ...visible.map((verse, index): Row => ({ kind: "verse", key: keys[index] ?? verse.id, verse })),
    ...(hidden > 0
      ? [
          {
            kind: "more" as const,
            group: section,
            hidden: Math.min(hidden, verseRows.step),
            busy: group.loadingMore,
          },
        ]
      : []),
  ];
}

export function openingWordRows(verses: FoundVerse[]): number {
  return verses[0]?.quality === "most" ? verseRows.weakVerses : verseRows.verses;
}

export function openingMeaningRows(): number {
  return verseRows.meaning;
}

type TypedRowsOptions = {
  query: string;
  locale: Locale;
  text: SearchText;
  verseText: VerseSearchText;
  siteText: LookupText;
  queryText: LookupText;
  lookup: LookupQuery;
  showLookup: boolean;
  found: SearchResult[];
  order: ResultSection[];
  expanded: SearchGroup[];
  byWords: VerseGroup;
  byMeaning: VerseGroup;
};

export function typedRows({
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
}: TypedRowsOptions): Row[] {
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
  const groups: SearchGroup[] = [];
  for (const result of found) {
    const group = groupOf(result.entry);
    if (!groups.includes(group)) groups.push(group);
  }
  const sections: Record<ResultSection, Row[]> = {
    lookup: lookupRows,
    verses: verseSection("verses", byWords, byWords.verses, {
      label: verseText.verses,
      ...(byWords.total > byWords.shown
        ? { aside: verseText.total.replace("{n}", new Intl.NumberFormat(locale).format(byWords.total)) }
        : {}),
    }),
    meaning: verseSection(
      "meaning",
      byMeaning,
      withoutShown(byMeaning.verses, byWords.verses.slice(0, byWords.shown)),
      { label: verseText.meaning },
    ),
    site: groups.flatMap((group): Row[] => {
      const own = found.filter((result) => groupOf(result.entry) === group);
      const open = expanded.includes(group);
      const visible = open ? own : own.slice(0, shownPerGroup);
      return [
        { kind: "heading", key: group, label: text.groups[group] },
        ...visible.map((result): Row => ({ kind: "result", result })),
        ...(own.length > visible.length ? [{ kind: "more" as const, group, hidden: own.length - visible.length }] : []),
      ];
    }),
  };
  return order.flatMap((section) => sections[section]);
}

type RestingRowsOptions = {
  locale: Locale;
  text: SearchText;
  entries: SearchEntry[];
  recentIds: string[];
  place: LastPlace | null;
};

export function restingRows({ locale, text, entries, recentIds, place }: RestingRowsOptions): Row[] {
  const recent = recentIds.flatMap((id): Row[] => {
    if (id.startsWith(lookupPrefix)) {
      const saved = id.slice(lookupPrefix.length);
      return [{ kind: "recent-lookup", query: saved, passages: lookupQuery(saved, locale).passages.length }];
    }
    if (id.startsWith(versePrefix)) {
      const verse = recentVerseOf(id);
      return verse ? [{ kind: "recent-verse", saved: id, verse }] : [];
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
}
