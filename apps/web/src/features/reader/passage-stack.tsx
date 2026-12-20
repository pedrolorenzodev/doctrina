"use client";

import { type ComponentProps, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReaderBody } from "@/features/reader/reader-body";
import type { ReaderChapter } from "@/content/get-reader-chapter";
import { setActiveChapter } from "@/lib/active-chapter";
import { scrollToY } from "@/lib/scroll";
import { useChosenTranslation } from "@/lib/use-chosen-translation";

type Panel = Omit<ComponentProps<typeof ReaderBody>["panel"], "bookName" | "chapter">;

export type StackChapter = {
  data: ReaderChapter;
  href: string;
  bookName: string;
  verses: [number, number][];
};

export type StackItem =
  | {
      kind: "passage";
      key: string;
      label: string;
      chapters: StackChapter[];
      bookNote: { count: number; nextHref: string; bookName: string } | null;
      over: string | null;
    }
  | { kind: "error"; key: string; source: string; message: string }
  | { kind: "duplicate"; key: string; label: string; first: string; passage: StackItem & { kind: "passage" } };

export type StackText = {
  full: string;
  back: string;
  list: string;
  showAll: string;
  showFewer: string;
  book: string;
  bookNext: string;
  over: string;
  duplicate: string;
  duplicateGo: string;
  duplicateShow: string;
};

type PassageStackProps = {
  items: StackItem[];
  query: string;
  text: StackText;
  panel: Panel;
  deuteroNotice: string;
  numberingNote: string;
};

const activeLine = 0.4;
const collapseMs = 380;

function reduced() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function blockTop(element: HTMLElement) {
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  return element.getBoundingClientRect().top + scrollY - margin;
}

function goTo(element: HTMLElement | null) {
  if (!element) return;
  const top = blockTop(element);
  if (reduced()) scrollTo({ top });
  else scrollToY(top);
}

const chevron = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    <path d="M3.5 6 8 10.5 12.5 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function inRanges(ranges: [number, number][]) {
  return (verse: number) => ranges.some(([from, to]) => verse >= from && verse <= to);
}

function PassageBlock({
  item,
  index,
  activeUnit,
  text,
  panel,
  deuteroNotice,
  numberingNote,
}: {
  item: StackItem & { kind: "passage" };
  index: number;
  activeUnit: string;
  text: StackText;
  panel: Panel;
  deuteroNotice: string;
  numberingNote: string;
}) {
  const block = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const first = item.chapters[0]?.data;
  const translation = useChosenTranslation(first?.views.map((view) => view.id) ?? [], first?.defaultId ?? "");
  const translationName = first?.views.find((view) => view.id === translation)?.displayName ?? "";
  const hasMore = item.chapters.some(({ data, verses }) =>
    (data.views.find((view) => view.id === data.defaultId)?.verses ?? []).some(
      (verse) => !inRanges(verses)(verse.verse),
    ),
  );
  const toggle = () => {
    const closing = full;
    setFull(!full);
    if (!closing) return;
    const settle = reduced() ? 0 : collapseMs + 40;
    window.setTimeout(() => requestAnimationFrame(() => goTo(block.current)), settle);
  };
  return (
    <section
      ref={block}
      id={`p${index}`}
      data-stack-item={item.key}
      data-full={full ? "" : undefined}
      className="lk-blk"
    >
      <header className="lk-head">
        <h2 className="lk-ref">{item.label}</h2>
        <span className="lk-tr">{translationName}</span>
        {item.bookNote ? (
          <p className="lk-note">
            {text.book.replace("{b}", item.bookNote.bookName).replace("{n}", String(item.bookNote.count))}{" "}
            <a className="lk-link" href={item.bookNote.nextHref}>
              {text.bookNext}
            </a>
          </p>
        ) : null}
        {item.over ? <p className="lk-note">{text.over.replace("{r}", item.over)}</p> : null}
      </header>
      <div className="lk-body">
        {item.chapters.map((chapter, position) => {
          const unit = `${index}-${position}`;
          const requested = inRanges(chapter.verses);
          return (
            <div key={unit} data-stack-unit={unit}>
              {position > 0 ? (
                <div className="lk-break">
                  {chapter.bookName} {chapter.data.chapter}
                </div>
              ) : null}
              <ReaderBody
                passage={{ requested, full }}
                views={chapter.data.views}
                wordCounts={chapter.data.wordCounts}
                uses={chapter.data.uses}
                defaultId={chapter.data.defaultId}
                bookId={chapter.data.book.id}
                deuteroNotice={chapter.data.book.section === "deuterocanon" ? deuteroNotice : null}
                numberingNote={numberingNote}
                idPrefix={`p${index}-${position}-`}
                href={chapter.href}
                active={unit === activeUnit}
                panel={{ ...panel, bookName: chapter.bookName, chapter: chapter.data.chapter }}
              />
            </div>
          );
        })}
        {hasMore ? (
          <div className="lk-act">
            <button type="button" className="lk-tbtn" aria-expanded={full} onClick={toggle}>
              {full ? text.back : text.full}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function PassageStack({ items, query, text, panel, deuteroNotice, numberingNote }: PassageStackProps) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [activeUnit, setActiveUnit] = useState("0-0");
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const [shown, setShown] = useState<Set<string>>(() => new Set());
  const units = useMemo(
    () =>
      items.flatMap((item, index) =>
        item.kind === "passage"
          ? item.chapters.map((chapter, position) => ({
              key: `${index}-${position}`,
              book: chapter.data.book.id,
              chapter: chapter.data.chapter,
              href: chapter.href,
            }))
          : [],
      ),
    [items],
  );

  useLayoutEffect(() => {
    const element = nav.current;
    const listElement = list.current;
    const stack = root.current;
    if (!element || !listElement || !stack) return;
    const measure = () => {
      stack.style.setProperty("--lk-nav-height", `${element.getBoundingClientRect().height}px`);
      stack.style.setProperty("--lk-list-height", `${listElement.scrollHeight}px`);
      setOverflows(listElement.scrollHeight > listElement.clientHeight + 1 || expanded);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(listElement);
    return () => observer.disconnect();
  }, [expanded]);

  useEffect(() => {
    const stack = root.current;
    const strip = document.querySelector<HTMLElement>("[data-reader-strip]");
    if (!stack || !strip) return;
    const align = () => {
      const edges = strip.getBoundingClientRect();
      const column = stack.getBoundingClientRect();
      stack.style.setProperty("--lk-pull-left", `${Math.max(0, column.left - edges.left)}px`);
      stack.style.setProperty("--lk-pull-right", `${Math.max(0, edges.right - column.right)}px`);
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(strip);
    observer.observe(stack);
    document.addEventListener("transitionend", align);
    return () => {
      observer.disconnect();
      document.removeEventListener("transitionend", align);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const blocks = [...(root.current?.querySelectorAll<HTMLElement>("[data-stack-item]") ?? [])];
      let best = 0;
      blocks.forEach((block, index) => {
        if (block.getBoundingClientRect().top <= innerHeight * 0.32) best = index;
      });
      if (blocks.length > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2)
        best = blocks.length - 1;
      setCurrent(best);
      const unitElements = [...(root.current?.querySelectorAll<HTMLElement>("[data-stack-unit]") ?? [])];
      let unit = unitElements[0]?.dataset.stackUnit ?? "0-0";
      for (const element of unitElements) {
        if (element.getBoundingClientRect().top <= innerHeight * activeLine) unit = element.dataset.stackUnit ?? unit;
      }
      setActiveUnit(unit);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const unit = units.find((entry) => entry.key === activeUnit) ?? units[0];
    setActiveChapter(
      unit ? { book: unit.book, chapter: unit.chapter, href: unit.href, previous: null, next: null } : null,
    );
  }, [activeUnit, units]);

  useEffect(() => () => setActiveChapter(null), []);

  useEffect(() => {
    const chip = list.current?.querySelectorAll<HTMLElement>(".lk-pass")[current];
    const row = list.current;
    if (!chip || !row || expanded) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth - 30)
      row.scrollTo({ left: Math.max(0, left - 40), behavior: reduced() ? "auto" : "smooth" });
  }, [current, expanded]);

  return (
    <div ref={root} className="lookup-stack">
      <p className="lk-query">
        <span>{query}</span>
      </p>
      <nav
        ref={nav}
        aria-label={text.list}
        data-expanded={expanded ? "" : undefined}
        data-overflows={overflows ? "" : undefined}
        className="lk-nav texture-layer"
      >
        <div className="lk-nav-row">
          <div ref={list} className="lk-nav-list">
            {items.map((item, index) => (
              <button
                key={item.key}
                type="button"
                className="lk-pass"
                aria-current={index === current}
                data-error={item.kind === "error" ? "" : undefined}
                data-duplicate={item.kind === "duplicate" ? "" : undefined}
                onClick={() => {
                  setCurrent(index);
                  goTo(root.current?.querySelector<HTMLElement>(`#p${index}`) ?? null);
                }}
              >
                {item.kind === "error" ? item.source : item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="lk-more"
            aria-expanded={expanded}
            aria-label={expanded ? text.showFewer : text.showAll}
            onClick={() => setExpanded((open) => !open)}
          >
            {chevron}
          </button>
        </div>
      </nav>
      <div className="lk-col">
        {items.map((item, index) => {
          if (item.kind === "error") {
            return (
              <section key={item.key} id={`p${index}`} data-stack-item={item.key} className="lk-blk lk-error">
                <h2>{item.source}</h2>
                <p>{item.message}</p>
              </section>
            );
          }
          if (item.kind === "duplicate" && !shown.has(item.key)) {
            const firstIndex = items.findIndex((entry) => entry.key === item.first);
            return (
              <section key={item.key} id={`p${index}`} data-stack-item={item.key} className="lk-blk lk-error">
                <h2>{item.label}</h2>
                <p>
                  {text.duplicate.replace("{r}", item.label)}{" "}
                  <button
                    type="button"
                    className="lk-link"
                    onClick={() => goTo(root.current?.querySelector<HTMLElement>(`#p${firstIndex}`) ?? null)}
                  >
                    {text.duplicateGo}
                  </button>{" "}
                  <button
                    type="button"
                    className="lk-link"
                    onClick={() => setShown((keys) => new Set(keys).add(item.key))}
                  >
                    {text.duplicateShow}
                  </button>
                </p>
              </section>
            );
          }
          const passage = item.kind === "duplicate" ? { ...item.passage, key: item.key } : item;
          return (
            <PassageBlock
              key={item.key}
              item={passage}
              index={index}
              activeUnit={activeUnit}
              text={text}
              panel={panel}
              deuteroNotice={deuteroNotice}
              numberingNote={numberingNote}
            />
          );
        })}
      </div>
    </div>
  );
}
