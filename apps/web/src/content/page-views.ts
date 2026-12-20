import { buildCitationView } from "@/content/citation-view";
import { spanishVerseText } from "@/content/bible/spanish-text";
import { spanishEditionAbbreviation } from "@/lib/spanish-edition";
import { expandSegment, sortedVerseKeys } from "@/content/expand-verses";
import { formatVerseRef } from "@/content/format-verse";
import type { GradeDefinition, GradeLine, Objection, TraditionPage } from "@doctrina/core/model/page";
import type { Registry } from "@doctrina/core/model/registry";
import type { UiText } from "@/content/ui-text/types";
import { parseInline, referencesIn } from "@doctrina/core/inline-refs";
import type { CitationView } from "@/lib/citation-view";
import type { Locale } from "@doctrina/core/locale";

export function verseViewId(segments: string[]): string {
  return `verse:${segments.join(",")}`;
}

export function verseLink(segments: string[], locale: Locale): { id: string; label: string } {
  return { id: verseViewId(segments), label: formatVerseRef(segments, locale) };
}

export function gradeViewId(statementId: string, index: number): string {
  return `grade:${statementId}:${index}`;
}

export function plainRich(text: string, locale: Locale): string {
  return parseInline(text)
    .map((node) => {
      if (node.kind === "text") return node.text;
      if (node.kind === "citation") return node.label;
      if (node.kind === "verse") return formatVerseRef(node.osis, locale);
      if (node.kind === "section") return node.label;
      return node.label ?? "";
    })
    .join("");
}

export function buildVerseView(segments: string[], registry: Registry, locale: Locale, text: UiText): CitationView {
  const sorted = sortedVerseKeys(Object.keys(registry.verses));
  const verses = segments.flatMap((segment) => expandSegment(segment, sorted));
  const reference = formatVerseRef(segments, locale);
  const quote = verses
    .map((key) => (locale === "es" ? spanishVerseText(key) : null) ?? registry.verses[key]?.text ?? "")
    .join(" ");
  const edition = (locale === "es" && spanishEditionAbbreviation) || text.citation.scriptureEdition;
  return {
    id: verseViewId(segments),
    kind: text.citation.scriptureKind,
    title: null,
    quote: { text: quote, lang: locale },
    quoteLanguage: null,
    definition: null,
    who: reference,
    locator: "",
    note: null,
    date: null,
    externalLink: null,
    copyText: `«${quote}» ${reference} (${edition})`,
    fullSource: false,
  };
}

export function buildGradeDefinitionView(
  id: string,
  grade: GradeDefinition,
  note: { label: string; text: string } | null,
  text: UiText,
): CitationView {
  return {
    id,
    kind: text.citation.gradeKind,
    title: grade.label,
    quote: null,
    quoteLanguage: null,
    definition: grade.definition ?? null,
    who: grade.sub ?? null,
    locator: grade.source.label,
    note,
    date: null,
    externalLink: null,
    copyText: null,
    fullSource: false,
  };
}

function buildGradeView(
  id: string,
  line: GradeLine,
  page: TraditionPage,
  locale: Locale,
  text: UiText,
): CitationView | null {
  if (line.kind !== "church") return null;
  const definition = page.authority.grades[line.grade];
  if (!definition) return null;
  return buildGradeDefinitionView(
    id,
    definition,
    line.basis ? { label: text.citation.gradeBasis, text: plainRich(line.basis, locale) } : null,
    text,
  );
}

type ViewCollector = {
  citations: Set<string>;
  verses: Map<string, string[]>;
  scan: (rich: string) => void;
};

function createCollector(): ViewCollector {
  const citations = new Set<string>();
  const verses = new Map<string, string[]>();
  const scan = (rich: string) => {
    const nodes = parseInline(rich);
    referencesIn(nodes).citations.forEach((id) => citations.add(id));
    for (const node of nodes) if (node.kind === "verse") verses.set(verseViewId(node.osis), node.osis);
  };
  return { citations, verses, scan };
}

function resolveViews(
  views: Record<string, CitationView>,
  { citations, verses }: ViewCollector,
  registry: Registry,
  locale: Locale,
  text: UiText,
): Record<string, CitationView> {
  for (const id of citations) views[id] = buildCitationView(id, registry, locale, text);
  for (const [id, segments] of verses) views[id] = buildVerseView(segments, registry, locale, text);
  return views;
}

export function collectObjectionViews(
  objection: Objection,
  others: Objection[],
  quoteIds: string[],
  registry: Registry,
  locale: Locale,
  text: UiText,
): Record<string, CitationView> {
  const collector = createCollector();
  collector.scan(objection.synthesis);
  for (const block of objection.answer) {
    collector.scan(block.type === "p" ? block.text : block.attribution);
  }
  others.forEach((other) => collector.scan(other.synthesis));
  quoteIds.forEach((id) => collector.citations.add(id));
  return resolveViews({}, collector, registry, locale, text);
}

export function collectPageViews(
  page: TraditionPage,
  registry: Registry,
  locale: Locale,
  text: UiText,
): Record<string, CitationView> {
  const views: Record<string, CitationView> = {};
  const collector = createCollector();
  const { citations, scan } = collector;
  const { definition, statements } = page.teach;
  scan(definition.text);
  definition.sources.forEach((source) => source.citations.forEach((id) => citations.add(id)));
  for (const statement of statements) {
    if (statement.question) scan(statement.question);
    scan(statement.text);
    statement.sources.forEach((source) => source.citations.forEach((id) => citations.add(id)));
    statement.status?.forEach((id) => citations.add(id));
    statement.grades.forEach((line, index) => {
      if (line.basis) scan(line.basis);
      const id = gradeViewId(statement.id, index);
      const view = buildGradeView(id, line, page, locale, text);
      if (view) views[id] = view;
    });
  }
  page.scripture.forEach((passage) => scan(passage.text));
  page.objections.items.forEach((objection) => scan(objection.synthesis));
  Object.values(page.authority.grades).forEach((grade) => grade.source.citations.forEach((id) => citations.add(id)));
  page.life.intro.forEach(scan);
  for (const item of page.life.items) {
    scan(item.text);
    item.sources.forEach((source) => source.citations.forEach((id) => citations.add(id)));
  }
  const { intro, fathers, closing } = page.why;
  [...intro, closing].forEach(scan);
  fathers.forEach((father) => father.citedIn.citations.forEach((id) => citations.add(id)));
  return resolveViews(views, collector, registry, locale, text);
}
