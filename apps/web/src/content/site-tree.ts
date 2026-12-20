import type { DoctrineId, TraditionId } from "@doctrina/core/model/ids";
import { doctrineIds, traditionIds } from "@doctrina/core/model/ids";
import { historyIndex } from "@/content/history-index";
import {
  doctrineHref,
  doctrineRoute,
  fatherHref,
  timelineHref,
  timelineRoute,
  fatherRoute,
  fatherWorkHref,
  fatherWorkRoute,
  objectionHref,
  objectionRoute,
  objectionsHref,
  objectionsRoute,
  passagesHref,
  passagesRoute,
  councilHref,
  councilRoute,
  councilsIndexHref,
  currentHref,
  currentRoute,
  currentsIndexHref,
  divisionHref,
  divisionRoute,
  divisionsIndexHref,
  fathersIndexHref,
  historyIndexRoute,
  movementHref,
  movementRoute,
  reformationIndexHref,
  earlyChristiansHref,
  earlyChristiansRoute,
  glossaryHref,
  myNotesHref,
  sourcesHref,
  traditionHref,
  traditionRoute,
} from "@/content/routes";
import { bibleBookRoute, bibleChapterBase, bibleChapterHref } from "@doctrina/core/bible-routes";
import { bibleBooks, bookListName, getBibleBook } from "@doctrina/core/bible-books";
import { bookNames } from "@doctrina/core/verse-names";
import type { Locale } from "@doctrina/core/locale";

export type TreeNode = {
  id: string;
  label: string;
  href: string | null;
  route: string | null;
  children: TreeNode[];
  kind?: "heading" | undefined;
  count?: number | undefined;
  chapters?: { base: string; count: number; name: string } | undefined;
  soon?: true | undefined;
  liveCount?: "notes" | undefined;
};

export type TreeGroup = {
  id: string;
  label: string;
  nodes: TreeNode[];
};

const doctrineNames: Record<Locale, Record<DoctrineId, string>> = {
  es: {
    eucharist: "La Eucaristía",
    justification: "La justificación",
    baptism: "El bautismo",
    papacy: "El papado",
    "sola-scriptura": "Sola Scriptura",
  },
  en: {
    eucharist: "The Eucharist",
    justification: "Justification",
    baptism: "Baptism",
    papacy: "The papacy",
    "sola-scriptura": "Sola Scriptura",
  },
};

const doctrineTitles: Record<Locale, Record<DoctrineId, string>> = {
  es: {
    eucharist: "Eucaristía",
    justification: "Justificación",
    baptism: "Bautismo",
    papacy: "Papado",
    "sola-scriptura": "Sola Scriptura",
  },
  en: {
    eucharist: "Eucharist",
    justification: "Justification",
    baptism: "Baptism",
    papacy: "Papacy",
    "sola-scriptura": "Sola Scriptura",
  },
};

const traditionNames: Record<Locale, Record<TraditionId, string>> = {
  es: {
    catholic: "Católica",
    orthodox: "Ortodoxa",
    lutheran: "Luterana",
    reformed: "Reformada",
    baptist: "Bautista",
    pentecostal: "Pentecostal",
  },
  en: {
    catholic: "Catholic",
    orthodox: "Orthodox",
    lutheran: "Lutheran",
    reformed: "Reformed",
    baptist: "Baptist",
    pentecostal: "Pentecostal",
  },
};

export type BuiltScreens = { doctrines: DoctrineId[]; pairs: string[] };

export type HistoryEntities = Record<
  "councils" | "currents" | "divisions" | "reformation",
  { id: string; name: string }[]
>;

export type PublishedPage = {
  doctrine: DoctrineId;
  tradition: TraditionId;
  objections: { id: string; short: string }[];
  themes: { id: string; name: string; ids: string[] }[];
  hasPassages: boolean;
};

export type TreeText = {
  groupDoctrines: string;
  tree: Record<
    | "bible"
    | "history"
    | "reference"
    | "passages"
    | "objections"
    | "earlyChristians"
    | "timeline"
    | "fathers"
    | "councils"
    | "heresies"
    | "divisions"
    | "reformation"
    | "glossary"
    | "sources"
    | "myNotes"
    | "ot"
    | "deutero"
    | "nt",
    string
  >;
};

const leaf = (id: string, label: string, count?: number): TreeNode => ({
  id,
  label,
  href: null,
  route: null,
  children: [],
  count,
});

const soon = (node: TreeNode): TreeNode => ({ ...node, children: [], soon: true });

const branch = (id: string, label: string, children: TreeNode[], count?: number): TreeNode => ({
  id,
  label,
  href: null,
  route: null,
  children,
  count,
});

function objectionNodes(
  locale: Locale,
  doctrine: DoctrineId,
  tradition: TraditionId,
  page: PublishedPage | undefined,
): TreeNode[] {
  if (!page) return [];
  const id = `${doctrine}/${tradition}`;
  const leafOf = (objection: { id: string; short: string }): TreeNode => ({
    ...leaf(`${id}/objections/${objection.id}`, objection.short),
    href: objectionHref(locale, doctrine, tradition, objection.id),
    route: objectionRoute(locale, doctrine, tradition, objection.id),
  });
  if (page.themes.length === 0) return page.objections.map(leafOf);
  return page.themes.flatMap((theme) => {
    const inTheme = theme.ids.flatMap((objectionId) =>
      page.objections.filter((objection) => objection.id === objectionId),
    );
    if (inTheme.length === 0) return [];
    return [
      { ...leaf(`${id}/objections/theme/${theme.id}`, theme.name), kind: "heading" as const },
      ...inTheme.map(leafOf),
    ];
  });
}

const bookKeys = Object.keys(bookNames);
const firstNewTestamentBook = bookKeys.indexOf("Matt");

export function buildSiteTree(
  locale: Locale,
  published: PublishedPage[],
  publishedDoctrines: DoctrineId[],
  text: TreeText,
  sourceCount: number,
  publishedFathers: string[],
  bookChapters: Map<string, number>,
  fatherWorks: Record<string, { id: string; label: string }[]>,
  built: BuiltScreens,
  entities: HistoryEntities,
): TreeGroup[] {
  const doctrineNodes = doctrineIds.map((doctrine) => {
    const doctrineBuilt =
      built.doctrines.includes(doctrine) || built.pairs.some((pair) => pair.startsWith(`${doctrine}/`));
    const node = {
      ...branch(doctrine, doctrineNames[locale][doctrine], [
        {
          ...(built.doctrines.includes(doctrine)
            ? leaf(`${doctrine}/early-christians`, text.tree.earlyChristians)
            : soon(leaf(`${doctrine}/early-christians`, text.tree.earlyChristians))),
          href: publishedDoctrines.includes(doctrine) ? earlyChristiansHref(locale, doctrine) : null,
          route: publishedDoctrines.includes(doctrine) ? earlyChristiansRoute(locale, doctrine) : null,
        },
        ...traditionIds.map((tradition) => {
          const page = published.find(
            (candidate) => candidate.doctrine === doctrine && candidate.tradition === tradition,
          );
          const id = `${doctrine}/${tradition}`;
          if (!built.pairs.includes(id)) return soon(leaf(id, traditionNames[locale][tradition]));
          const children = [
            page?.hasPassages
              ? {
                  ...leaf(`${id}/passages`, text.tree.passages),
                  href: passagesHref(locale, doctrine, tradition),
                  route: passagesRoute(locale, doctrine, tradition),
                }
              : soon(leaf(`${id}/passages`, text.tree.passages)),
            page && page.objections.length > 0
              ? {
                  ...branch(
                    `${id}/objections`,
                    text.tree.objections,
                    objectionNodes(locale, doctrine, tradition, page),
                  ),
                  href: objectionsHref(locale, doctrine, tradition),
                  route: objectionsRoute(locale, doctrine, tradition),
                }
              : soon(leaf(`${id}/objections`, text.tree.objections)),
          ];
          return {
            id,
            label: traditionNames[locale][tradition],
            href: page ? traditionHref(locale, doctrine, tradition) : null,
            route: page ? traditionRoute(locale, doctrine, tradition) : null,
            children,
          };
        }),
      ]),
      href: publishedDoctrines.includes(doctrine) ? doctrineHref(locale, doctrine) : null,
      route: publishedDoctrines.includes(doctrine) ? doctrineRoute(locale, doctrine) : null,
    };
    return doctrineBuilt ? node : soon(node);
  });
  const book = (key: string) => {
    const entry = getBibleBook(key);
    const label = entry ? bookListName(entry, locale) : key;
    const node = leaf(`book/${key}`, label);
    if (!entry) return node;
    const count = bookChapters.get(key);
    if (!count) {
      // TODO: the book has no chapters in the local corpus; it opens chapter 1 until the corpus is loaded
      return { ...node, href: bibleChapterHref(locale, entry, 1), route: bibleBookRoute(locale, entry) };
    }
    return {
      ...node,
      route: bibleBookRoute(locale, entry),
      count,
      chapters: { base: bibleChapterBase(locale, entry), count, name: entry.names[locale] },
    };
  };
  const otBooks = bookKeys.slice(0, firstNewTestamentBook);
  const deuteroBooks = bibleBooks.filter((entry) => entry.section === "deuterocanon").map((entry) => entry.id);
  const ntBooks = bookKeys.slice(firstNewTestamentBook);
  const { counts, fathers } = historyIndex;
  const entityNodes = (
    section: string,
    list: { id: string; name: string }[],
    href: (locale: Locale, id: string) => string,
    route: (locale: Locale, id: string) => string,
  ) =>
    list.map((entity) => ({
      ...leaf(`${section}/${entity.id}`, entity.name),
      href: href(locale, entity.id),
      route: route(locale, entity.id),
    }));
  return [
    { id: "doctrines", label: text.groupDoctrines, nodes: doctrineNodes },
    {
      id: "bible",
      label: text.tree.bible,
      nodes: [
        branch("bible/ot", text.tree.ot, otBooks.map(book), otBooks.length),
        branch("bible/deutero", text.tree.deutero, deuteroBooks.map(book), deuteroBooks.length),
        branch("bible/nt", text.tree.nt, ntBooks.map(book), ntBooks.length),
      ],
    },
    {
      id: "history",
      label: text.tree.history,
      nodes: [
        {
          ...leaf("history/timeline", text.tree.timeline),
          ...(publishedFathers.length > 0 ? { href: timelineHref(locale), route: timelineRoute(locale) } : {}),
        },
        {
          ...branch(
            "history/fathers",
            text.tree.fathers,
            fathers.map((father) => ({
              ...branch(
                `history/fathers/${father.id}`,
                father[locale],
                (fatherWorks[father.id] ?? []).map((work) => ({
                  ...leaf(`history/works/${work.id}`, work.label),
                  href: fatherWorkHref(locale, work.id),
                  route: fatherWorkRoute(locale, work.id),
                })),
              ),
              ...(publishedFathers.includes(father.id)
                ? { href: fatherHref(locale, father.id), route: fatherRoute(locale, father.id) }
                : {}),
            })),
            counts.fathers,
          ),
          href: fathersIndexHref(locale),
          route: historyIndexRoute(locale, "fathers"),
        },
        {
          ...branch(
            "history/councils",
            text.tree.councils,
            entityNodes("history/councils", entities.councils, councilHref, councilRoute),
            entities.councils.length,
          ),
          href: councilsIndexHref(locale),
          route: historyIndexRoute(locale, "councils"),
        },
        {
          ...branch(
            "history/heresies",
            text.tree.heresies,
            entityNodes("history/heresies", entities.currents, currentHref, currentRoute),
            entities.currents.length,
          ),
          href: currentsIndexHref(locale),
          route: historyIndexRoute(locale, "currents"),
        },
        {
          ...branch(
            "history/divisions",
            text.tree.divisions,
            entityNodes("history/divisions", entities.divisions, divisionHref, divisionRoute),
            entities.divisions.length,
          ),
          href: divisionsIndexHref(locale),
          route: historyIndexRoute(locale, "divisions"),
        },
        {
          ...branch(
            "history/reformation",
            text.tree.reformation,
            entityNodes("history/reformation", entities.reformation, movementHref, movementRoute),
            entities.reformation.length,
          ),
          href: reformationIndexHref(locale),
          route: historyIndexRoute(locale, "reformation"),
        },
      ],
    },
    {
      id: "reference",
      label: text.tree.reference,
      nodes: [
        locale === "es"
          ? { ...leaf("reference/glossary", text.tree.glossary), href: glossaryHref(locale), route: "/es/glossary" }
          : leaf("reference/glossary", text.tree.glossary),
        {
          ...leaf("reference/sources", text.tree.sources, sourceCount),
          href: sourcesHref(locale),
          route: `/${locale}/sources`,
        },
        {
          ...leaf("reference/my-notes", text.tree.myNotes),
          href: myNotesHref(locale),
          route: `/${locale}/my-notes`,
          liveCount: "notes",
        },
      ],
    },
  ];
}

const doctrineSubjects: Record<Locale, Record<DoctrineId, string>> = {
  es: {
    eucharist: "la Eucaristía",
    justification: "la justificación",
    baptism: "el bautismo",
    papacy: "el papado",
    "sola-scriptura": "Sola Scriptura",
  },
  en: {
    eucharist: "the Eucharist",
    justification: "justification",
    baptism: "baptism",
    papacy: "the papacy",
    "sola-scriptura": "Sola Scriptura",
  },
};

export function doctrineSubject(locale: Locale, doctrine: DoctrineId): string {
  return doctrineSubjects[locale][doctrine];
}

export function doctrineName(locale: Locale, doctrine: DoctrineId): string {
  return doctrineNames[locale][doctrine];
}

export function traditionName(locale: Locale, tradition: TraditionId): string {
  return traditionNames[locale][tradition];
}

export function doctrineTitle(locale: Locale, doctrine: DoctrineId): string {
  return doctrineTitles[locale][doctrine];
}
