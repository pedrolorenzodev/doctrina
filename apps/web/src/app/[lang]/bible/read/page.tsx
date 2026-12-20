import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageHeader } from "@/components/page-header";
import { PageMain } from "@/components/page-main";
import { getBookIndex } from "@/content/get-book-index";
import { getReaderChapter, type ReaderChapter } from "@/content/get-reader-chapter";
import { getUiText } from "@/content/ui-text/get-ui-text";
import { PassageStack, type StackItem } from "@/features/reader/passage-stack";
import { readerPanelText, readerStripText } from "@/features/reader/reader-page-text";
import { ReaderFormatScript } from "@/features/reader/reader-format-script";
import { ReaderSizeScript } from "@/features/reader/reader-size-script";
import { ReaderStrip } from "@/features/reader/reader-strip";
import { ReaderTextScript } from "@/features/reader/reader-text-script";
import { RedNoticeScript } from "@/features/reader/red-notice-script";
import { askText } from "@/features/reader-ai/text";
import { deuterocanonNotice } from "@/content/bible/default-edition";
import { currentLocale } from "@/lib/current-locale";
import { getBibleBook } from "@doctrina/core/bible-books";
import { bibleChapterHref } from "@doctrina/core/bible-routes";
import { bibleSegments } from "@doctrina/core/bible-segments";
import { lookupStructure } from "@doctrina/core/bible-reference/language";
import { passageLabel } from "@doctrina/core/bible-reference/lookup";
import { parseRouteTokens, passageToken } from "@doctrina/core/bible-reference/route";
import { type ResolvedPassage, resolveReferences } from "@doctrina/core/bible-reference/resolve";
import type { Locale } from "@doctrina/core/locale";

const stackSegments: Record<Locale, string> = { es: "leer", en: "read" };

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  return { title: getUiText(locale).reader.stack.pageTitle };
}

function versesOf(passage: ResolvedPassage, chapter: number, count: number): [number, number][] {
  return passage.spans.flatMap(({ from, to }): [number, number][] => {
    if (chapter < from.chapter || chapter > to.chapter) return [];
    return [[chapter === from.chapter ? from.verse : 1, chapter === to.chapter ? to.verse : count]];
  });
}

function chaptersOf(passage: ResolvedPassage): number[] {
  const chapters = new Set<number>();
  for (const { from, to } of passage.spans) for (let c = from.chapter; c <= to.chapter; c += 1) chapters.add(c);
  return [...chapters];
}

export default async function PassagesRoute({ searchParams }: PageProps<"/[lang]/bible/read">) {
  const locale = await currentLocale();
  const raw = (await searchParams).p;
  const tokens = (Array.isArray(raw) ? raw.join(";") : (raw ?? "")).trim();
  const text = getUiText(locale);
  const lookup = text.search.lookup;
  const stack = text.reader.stack;
  const ask = askText[locale];
  const structure = lookupStructure(locale);
  const parts = parseRouteTokens(tokens);
  const resolved = resolveReferences(parts, structure);
  const loading = new Map<string, Promise<ReaderChapter | null>>();
  const load = (book: string, chapter: number) => {
    const key = `${book}.${chapter}`;
    let pending = loading.get(key);
    if (!pending) {
      pending = getReaderChapter(locale, book, chapter);
      loading.set(key, pending);
    }
    return pending;
  };
  const stackHref = (next: string[]) =>
    `/${locale}/${bibleSegments[locale]}/${stackSegments[locale]}?p=${next.join(";")}`;
  const tokenList = parts.map((part) => part.source);

  const passageItem = async (passage: ResolvedPassage, index: number, key: string) => {
    const book = getBibleBook(passage.book)!;
    const chapters = await Promise.all(
      chaptersOf(passage).map(async (chapter) => {
        const data = await load(book.id, chapter);
        if (!data) return null;
        const count = data.views.find((view) => view.id === data.defaultId)?.verses.length ?? 0;
        return {
          data,
          href: bibleChapterHref(locale, book, chapter),
          bookName: book.names[locale],
          verses: versesOf(passage, chapter, count),
        };
      }),
    );
    const earlier = resolved
      .slice(0, index)
      .flatMap((part) => ("passage" in part && !part.passage.duplicate ? [part.passage] : []))
      .find(
        (other) =>
          other.book === passage.book &&
          passage.spans.some((span) =>
            other.spans.some(
              (o) =>
                (span.from.chapter < o.to.chapter ||
                  (span.from.chapter === o.to.chapter && span.from.verse <= o.to.verse)) &&
                (o.from.chapter < span.to.chapter ||
                  (o.from.chapter === span.to.chapter && o.from.verse <= span.to.verse)),
            ),
          ),
      );
    const bookCount = structure[passage.book]?.length ?? 0;
    return {
      kind: "passage" as const,
      key,
      label: passageLabel(passage, locale),
      chapters: chapters.flatMap((entry) => (entry ? [entry] : [])),
      bookNote:
        passage.kind === "book" && bookCount > 1
          ? {
              count: bookCount,
              bookName: book.names[locale],
              nextHref: stackHref(
                tokenList.flatMap((token, position) =>
                  position === index ? [`${passage.book.toLowerCase()}.1`, `${passage.book.toLowerCase()}.2`] : [token],
                ),
              ),
            }
          : null,
      over: earlier && !passage.duplicate ? passageLabel(earlier, locale) : null,
    };
  };

  const items: StackItem[] = await Promise.all(
    resolved.map(async (part, index): Promise<StackItem> => {
      const key = `${index}:${part.source}`;
      if ("error" in part) {
        const message =
          part.error === "unknown-book"
            ? lookup.unknownBook.replace("{s}", part.source)
            : part.error === "reversed-range"
              ? lookup.reversed
              : part.error === "book-not-in-translation"
                ? lookup.notInEdition
                : lookup.badLocator.replace("{s}", part.source);
        return { kind: "error", key, source: part.source, message };
      }
      const item = await passageItem(part.passage, index, key);
      if (!part.passage.duplicate) return item;
      const firstIndex = resolved.findIndex(
        (other) => "passage" in other && passageToken(other.passage) === passageToken(part.passage),
      );
      return {
        kind: "duplicate",
        key,
        label: item.label,
        first: `${firstIndex}:${resolved[firstIndex]?.source ?? ""}`,
        passage: { ...item, over: null },
      };
    }),
  );

  const firstChapter = items.find((item) => item.kind === "passage" && item.chapters[0]);
  const first = firstChapter?.kind === "passage" ? firstChapter.chapters[0]?.data : undefined;
  const stripText = readerStripText(locale);
  const books = await getBookIndex(locale);
  const query = items.map((item) => (item.kind === "error" ? item.source : item.label)).join("; ");

  return (
    <PageMain wideGutter>
      <ReaderSizeScript />
      <ReaderTextScript />
      <ReaderFormatScript />
      <RedNoticeScript />
      {first ? (
        <ReaderStrip
          parallelText={stripText.parallelText}
          textText={stripText.textText}
          pickerText={stripText.pickerText}
          options={first.views.map(({ id, abbreviation, displayName, language }) => ({
            id,
            abbreviation,
            displayName,
            language,
          }))}
          defaultId={first.defaultId}
          yourNotes={{ label: text.reader.yourNotes.button, book: first.book.id, chapter: first.chapter }}
          bookPicker={{
            text: stripText.bookPickerText,
            books,
            title: stack.title,
            pinnedTitle: stack.title,
            chapterTitle: text.reader.chapterTitle,
          }}
          neighbors={{
            previous: null,
            next: null,
            previousLabel: text.reader.previous,
            nextLabel: text.reader.next,
            stepAria: text.reader.stepAria,
          }}
        />
      ) : null}
      <div className="reader-column mx-auto max-w-stack">
        <div className="mb-3">
          <Breadcrumbs label={text.shell.breadcrumb} trail={[{ label: text.shell.tree.bible }]} current={stack.title} />
        </div>
        <PageHeader size="reader" title={stack.title} />
        {items.length > 0 ? (
          <PassageStack
            items={items}
            query={query}
            text={stack}
            panel={readerPanelText(locale, ask)}
            deuteroNotice={await deuterocanonNotice(locale, text.reader)}
            numberingNote={text.reader.numberingNote}
          />
        ) : (
          <p className="mt-6 text-ui-sm text-ink-3">{stack.empty}</p>
        )}
      </div>
    </PageMain>
  );
}
