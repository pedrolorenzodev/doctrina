import Link from "next/link";
import { Fragment, type ReactNode, type RefObject } from "react";
import type { BibleVerse, ChapterStructure } from "@doctrina/core/model/bible";
import type { Segment } from "@doctrina/core/highlights";
import { NoteMarkers } from "@/features/reader/note-markers";
import { splitByRed } from "@doctrina/core/text-pieces";

export type SecondReading = {
  id: string;
  mode: "below" | "side";
  abbreviation: string;
  name: string;
  lang: string;
  verses: Map<number, { text: string; red: [number, number][] | undefined }>;
};

export type PassageFocus = { requested: (verse: number) => boolean; full: boolean };

type ChapterTextProps = {
  passage?: PassageFocus | null;
  editionName: string;
  second: SecondReading | null;
  heads: ReactNode;
  verses: BibleVerse[];
  structure: ChapterStructure | null;
  lang: string;
  selected: number | null;
  selectedSecond: number | null;
  segmentsOf: (verse: BibleVerse) => Segment[];
  secondSegmentsOf: (verse: number, length: number) => Segment[];
  rootRef: RefObject<HTMLDivElement | null>;
  idPrefix: string;
  noteMarkOf: (verse: number) => string | null;
  headingMarkOf?: (verse: number, separated: boolean) => ReactNode;
  verseMarkOf?: (verse: number) => ReactNode;
  previewed: number | null;
  onPreview: (verse: number | null) => void;
  cards: ReactNode;
  cardsShown: boolean;
  onMark: (verse: number, opener: HTMLElement) => void;
  onSelect: (verse: number, byKeyboard: boolean, opener: HTMLElement) => void;
  onSelectSecond: (verse: number, byKeyboard: boolean, opener: HTMLElement) => void;
};

export function ChapterText({
  passage = null,
  editionName,
  second,
  heads,
  verses,
  structure,
  lang,
  selected,
  selectedSecond,
  segmentsOf,
  secondSegmentsOf,
  rootRef,
  idPrefix,
  noteMarkOf,
  headingMarkOf = () => null,
  verseMarkOf = () => null,
  previewed,
  onPreview,
  cards,
  cardsShown,
  onMark,
  onSelect,
  onSelectSecond,
}: ChapterTextProps) {
  const paragraphStarts = new Set(structure?.paragraphs);
  const headingAt = new Map(structure?.sections.map((section) => [section.from, section.title]));
  const parallelsAt = new Map(structure?.sections.map((section) => [section.from, section.parallels ?? []]));
  const side = second?.mode === "side";
  const renderVerse = (verse: BibleVerse) => (
    <Fragment key={verse.verse}>
      {headingAt.has(verse.verse) ? (
        <h3
          data-section-heading=""
          className={`mt-8 mb-2.5 font-head text-section-heading font-reader-heading text-ink first:mt-0 ${second?.mode === "side" ? "col-span-2" : ""}`}
        >
          {headingAt.get(verse.verse)}
        </h3>
      ) : null}
      {headingAt.has(verse.verse) && headingMarkOf(verse.verse, false) ? (
        <p
          data-commentary-line=""
          data-section-parallels={(parallelsAt.get(verse.verse) ?? []).length > 0 || undefined}
          className={`-mt-1 mb-3 flex flex-wrap gap-x-3.5 gap-y-1 font-ui text-ui-sm leading-snug text-ink-3 ${second?.mode === "side" ? "col-span-2" : ""}`}
        >
          {headingMarkOf(verse.verse, (parallelsAt.get(verse.verse) ?? []).length > 0)}
          {(parallelsAt.get(verse.verse) ?? []).map((passage) => (
            <Link key={passage.label} href={passage.href} className="link-source hit-44">
              {passage.label}
            </Link>
          ))}
        </p>
      ) : (parallelsAt.get(verse.verse) ?? []).length > 0 ? (
        <p
          data-section-parallels=""
          className={`-mt-1 mb-3 flex flex-wrap gap-x-3.5 gap-y-1 font-ui text-ui-sm leading-snug text-ink-3 ${second?.mode === "side" ? "col-span-2" : ""}`}
        >
          {parallelsAt.get(verse.verse)!.map((passage) => (
            <Link key={passage.label} href={passage.href} className="link-source hit-44">
              {passage.label}
            </Link>
          ))}
        </p>
      ) : null}
      <p
        id={`${idPrefix}v-${verse.verse}`}
        data-paragraph-start={paragraphStarts.has(verse.verse) || undefined}
        data-requested={passage?.requested(verse.verse) || undefined}
        className={`relative verse-mid${passage?.requested(verse.verse) ? " lookup-requested" : ""} -mx-3 mb-1.5 rounded-6 px-3 py-2 font-body text-reader font-reader text-ink-2 arrival-mark data-marked:bg-mark ${indentOf(Boolean(noteMarkOf(verse.verse)), Boolean(verseMarkOf(verse.verse)))}`}
      >
        <span className="mb-0.5 flex min-h-6 items-center gap-2 font-ui text-division font-normal text-ink-3 tabular-nums md:contents">
          <span className="md:absolute md:verse-number-top md:-left-13 md:w-14 md:indent-0 md:text-right">
            {verse.label ?? verse.verse}
          </span>
          {verseMarkOf(verse.verse)}
          {noteMarkOf(verse.verse) ? (
            <NoteMarkers
              shifted={Boolean(verseMarkOf(verse.verse))}
              mark={noteMarkOf(verse.verse) ?? ""}
              previewed={previewed === verse.verse}
              hideLabel={cardsShown}
              onOpen={(event) => onMark(verse.verse, event.currentTarget)}
              onPreview={(on) => onPreview(on ? verse.verse : null)}
            />
          ) : null}
        </span>
        <span
          role="button"
          data-verse-text={verse.verse}
          tabIndex={0}
          aria-pressed={selected === verse.verse}
          onClick={(event) => onSelect(verse.verse, event.detail === 0, event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onSelect(verse.verse, true, event.currentTarget);
          }}
          className={verseButtonClassName}
        >
          <Marked text={verse.text} red={verse.red} segments={segmentsOf(verse)} />
        </span>
      </p>
      {second ? (
        <div
          lang={second.lang}
          data-second-verse={verse.verse}
          className={
            second.mode === "side"
              ? "-mx-3 mb-1.5 px-3 py-2 font-body text-reader font-reader text-ink-2"
              : "-mt-1 mb-1.5 ml-4.5 border-l border-rule-2 pl-3.5 font-body text-reader-second font-light text-ink-prose"
          }
        >
          {second.verses.get(verse.verse) ? (
            <>
              {second.mode === "below" ? (
                <span className="mr-2 font-ui text-label font-medium text-ink-3">{second.abbreviation}</span>
              ) : null}
              <span
                role="button"
                data-second-text={verse.verse}
                data-translation={second.id}
                tabIndex={0}
                aria-pressed={selectedSecond === verse.verse}
                onClick={(event) => onSelectSecond(verse.verse, event.detail === 0, event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelectSecond(verse.verse, true, event.currentTarget);
                }}
                className={verseButtonClassName}
              >
                <Marked
                  text={second.verses.get(verse.verse)!.text}
                  red={second.verses.get(verse.verse)!.red}
                  segments={secondSegmentsOf(verse.verse, second.verses.get(verse.verse)!.text.length)}
                />
              </span>
            </>
          ) : null}
        </div>
      ) : null}
    </Fragment>
  );
  const runs: { requested: boolean; verses: BibleVerse[] }[] = [];
  for (const verse of verses) {
    const requested = passage ? passage.requested(verse.verse) : true;
    const last = runs[runs.length - 1];
    if (last && last.requested === requested) last.verses.push(verse);
    else runs.push({ requested, verses: [verse] });
  }
  const firstRequested = runs.findIndex((run) => run.requested);
  const lastRequested = runs.findLastIndex((run) => run.requested);
  return (
    <div
      ref={rootRef}
      lang={lang}
      data-chapter-text=""
      data-edition-name={editionName}
      data-second={second ? second.mode : undefined}
      className={`relative ${passage ? "" : "mt-8.5"} ${second?.mode === "side" ? "grid max-w-wide grid-cols-2 gap-x-10" : passage ? "" : "max-w-reader"}`}
    >
      {second?.mode === "side" ? (
        <div className="col-span-2 mb-1.5 grid grid-cols-2 gap-x-10 border-b border-rule pb-3">{heads}</div>
      ) : null}
      {passage
        ? runs.map((run, index) =>
            run.requested ? (
              <Fragment key={`run-${run.verses[0]?.verse}`}>{run.verses.map(renderVerse)}</Fragment>
            ) : (
              <Fragment key={`run-${run.verses[0]?.verse}`}>
                {index > firstRequested && index < lastRequested ? (
                  <p aria-hidden="true" className={`lookup-gap lookup-gap-mark ${side ? "col-span-2" : ""}`}></p>
                ) : null}
                <div className={`lookup-collapse ${side ? "col-span-2" : ""}`}>
                  <div inert={!passage.full} className={side ? "grid grid-cols-2 gap-x-10" : ""}>
                    {run.verses.map(renderVerse)}
                  </div>
                </div>
              </Fragment>
            ),
          )
        : verses.map(renderVerse)}
      {cards}
    </div>
  );
}

function indentOf(note: boolean, commentary: boolean): string {
  if (note && commentary) return "md:indent-11.5";
  return note || commentary ? "md:indent-5.75" : "";
}

const verseButtonClassName =
  "cursor-pointer rounded-3 box-decoration-clone transition-colors duration-280 ease-standard hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-pressed:bg-accent-weak";

type MarkedProps = { text: string; red: [number, number][] | undefined; segments: Segment[] };

function Marked({ text, red, segments }: MarkedProps) {
  return segments.map((segment) =>
    segment.color ? (
      <mark
        key={segment.from}
        data-highlight={segment.color}
        className="highlight-mark rounded-2 text-inherit box-decoration-clone"
      >
        <Red text={text} from={segment.from} to={segment.to} red={red} />
      </mark>
    ) : (
      <Red key={segment.from} text={text} from={segment.from} to={segment.to} red={red} />
    ),
  );
}

type RedProps = { text: string; from: number; to: number; red: [number, number][] | undefined };

function Red({ text, from, to, red }: RedProps) {
  return splitByRed(from, to, red).map((piece) =>
    piece.red ? (
      <span key={piece.from} data-jesus="" className="text-jesus">
        {text.slice(piece.from, piece.to)}
      </span>
    ) : (
      text.slice(piece.from, piece.to)
    ),
  );
}
