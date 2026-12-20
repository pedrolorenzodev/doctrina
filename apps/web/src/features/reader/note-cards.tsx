"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { notePreviewText } from "@doctrina/core/note-preview";

export type NoteCard = { id: string; verse: number; place: string; text: string; date: string };

type NoteCardsProps = {
  label: string;
  cards: NoteCard[];
  hidden: boolean;
  rootRef: RefObject<HTMLDivElement | null>;
  topOf: (root: HTMLElement, verse: string) => number;
  onOpen: (id: string, opener: HTMLElement) => void;
  onPreview: (id: string | null) => void;
  previewed: number | null;
};

const gapPx = 8;

export function verseTop(root: HTMLElement, verse: string, idPrefix: string): number {
  const unit = document.getElementById(`${idPrefix}v-${verse}`);
  if (!unit) return 0;
  const line = unit.querySelector<HTMLElement>("[data-verse-text]")?.getClientRects()[0];
  if (getComputedStyle(unit).display !== "inline" || !line) return unit.offsetTop;
  return line.top - root.getBoundingClientRect().top;
}
const resizeDelayMs = 150;

export function NoteCards({ label, cards, hidden, rootRef, topOf, onOpen, onPreview, previewed }: NoteCardsProps) {
  const box = useRef<HTMLDivElement>(null);
  const [rootChecks, setRootChecks] = useState(0);

  useLayoutEffect(() => {
    const container = box.current;
    const root = rootRef.current;
    if (!container) return;
    if (!root) {
      const frame = requestAnimationFrame(() => setRootChecks((count) => count + 1));
      return () => cancelAnimationFrame(frame);
    }
    let timer = 0;
    const place = () => {
      if (container.offsetParent === null) return;
      let floor = 0;
      for (const card of container.querySelectorAll<HTMLElement>("[data-note-card]")) {
        const top = Math.max(topOf(root, card.dataset.verse ?? ""), floor);
        card.style.setProperty("--note-top", `${top}px`);
        floor = top + card.offsetHeight + gapPx;
      }
    };
    const later = () => {
      clearTimeout(timer);
      timer = window.setTimeout(place, resizeDelayMs);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(root);
    window.addEventListener("resize", later);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("resize", later);
    };
  }, [cards, hidden, rootRef, topOf, rootChecks]);

  useEffect(() => () => onPreview(null), [onPreview]);

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-note-cards={hidden || cards.length === 0 ? undefined : ""}
      className={`absolute top-0 left-full ml-10 w-note-card ${hidden ? "hidden" : "hidden notes:block"}`}
    >
      {cards.map((card) => (
        <button
          key={card.id}
          type="button"
          data-note-card
          data-verse={card.verse}
          data-preview={previewed === card.verse || undefined}
          onClick={(event) => onOpen(card.id, event.currentTarget)}
          onPointerEnter={() => onPreview(card.id)}
          onPointerLeave={() => onPreview(null)}
          onFocus={() => onPreview(card.id)}
          onBlur={() => onPreview(null)}
          className="absolute top-(--note-top) left-0 block w-full cursor-pointer border-l border-rule-2 pt-1.5 pr-2 pb-2 pl-3.5 text-left transition-colors duration-150 ease-standard hover:border-accent focus-visible:border-accent data-preview:border-accent"
        >
          <span className="block text-ui-2xs text-ink-3">{card.place}</span>
          <span className="line-clamp-6 font-body text-note-card font-light whitespace-pre-wrap wrap-break-word text-ink-2">
            {notePreviewText(card.text)}
          </span>
          <span className="mt-1 block text-ui-2xs text-ink-3 tabular-nums">{card.date}</span>
        </button>
      ))}
    </div>
  );
}
