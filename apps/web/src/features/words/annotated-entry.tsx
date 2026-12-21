"use client";

import { useRef, useState, type PointerEvent } from "react";
import { OriginalScripts } from "@/components/original-scripts";
import { MoreButton } from "@/components/ui/more-button";
import type { EntryPart, StudyAbbreviationView } from "@/content/get-word-study";
import { easeReveal, prefersReducedMotion } from "@/lib/branch-motion";

const easeExit = "cubic-bezier(0.4, 0, 1, 1)";
const heightMs = 380;
const riseMs = 420;
const fadeMs = 180;

type AnnotatedEntryProps = {
  parts: EntryPart[];
  abbreviations: StudyAbbreviationView[];
  text: { show: string; hide: string; title: string; source: string };
};

export function AnnotatedEntry({ parts, abbreviations, text }: AnnotatedEntryProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [lit, setLit] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<number, HTMLDivElement>());

  const toggle = () => {
    const element = box.current;
    const inner = element?.firstElementChild as HTMLElement | null;
    const next = !open;
    setOpen(next);
    if (!element || !inner) return;
    const from = element.hidden ? 0 : element.getBoundingClientRect().height;
    for (const animation of [...element.getAnimations(), ...inner.getAnimations()]) animation.cancel();
    if (prefersReducedMotion()) {
      element.hidden = !next;
      return;
    }
    if (next) {
      element.hidden = false;
      element.style.removeProperty("height");
      const full = element.scrollHeight;
      element.animate([{ height: `${from}px` }, { height: `${full}px` }], { duration: heightMs, easing: easeReveal });
      inner.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: riseMs, easing: easeReveal },
      );
      return;
    }
    void close(element, inner, from);
  };

  const close = async (element: HTMLElement, inner: HTMLElement, from: number) => {
    element.style.height = `${from}px`;
    try {
      await inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fadeMs, easing: easeExit, fill: "forwards" })
        .finished;
      await element.animate([{ height: `${from}px` }, { height: "0px" }], { duration: heightMs, easing: easeReveal })
        .finished;
      element.hidden = true;
      for (const animation of inner.getAnimations()) animation.cancel();
    } catch {
      return;
    } finally {
      element.style.removeProperty("height");
    }
  };

  const choose = (key: number) => {
    const next = active === key ? null : key;
    setActive(next);
    const row = next === null ? null : rows.current.get(next);
    if (!row) return;
    const rect = row.getBoundingClientRect();
    if (rect.bottom > innerHeight || rect.top < 60)
      row.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  const hover = (key: number) => (event: PointerEvent) => {
    if (event.pointerType !== "touch") setLit(key);
  };
  const leave = () => setLit(null);
  const marks = (key: number) => ({
    ...(active === key ? { "data-on": "" } : {}),
    ...(lit === key ? { "data-lit": "" } : {}),
  });

  return (
    <>
      <MoreButton expanded={open} controls="original-entry" onClick={toggle}>
        {open ? text.hide : text.show}
      </MoreButton>
      <div ref={box} id="original-entry" className="overflow-hidden" hidden>
        <div className="pt-1 pb-2">
          <p lang="en" className="word-entry">
            {parts.map((part, index) =>
              part.abbreviation === null ? (
                <OriginalScripts key={index} text={part.text} />
              ) : (
                <button
                  key={index}
                  type="button"
                  className="word-abbreviation"
                  data-abbreviation={part.abbreviation}
                  aria-describedby={`abbreviation-${part.abbreviation}`}
                  onClick={() => choose(part.abbreviation ?? -1)}
                  onPointerEnter={hover(part.abbreviation)}
                  onPointerLeave={leave}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible")) setLit(part.abbreviation);
                  }}
                  onBlur={leave}
                  {...marks(part.abbreviation)}
                >
                  <OriginalScripts text={part.text} />
                </button>
              ),
            )}
          </p>
          <p className="word-abbreviations-title">{text.title}</p>
          <dl className="word-abbreviation-list">
            {abbreviations.map((abbreviation) => (
              <div
                key={abbreviation.key}
                ref={(row) => {
                  if (row) rows.current.set(abbreviation.key, row);
                  else rows.current.delete(abbreviation.key);
                }}
                data-abbreviation-row={abbreviation.key}
                onPointerEnter={hover(abbreviation.key)}
                onPointerLeave={leave}
                {...marks(abbreviation.key)}
              >
                <dt>
                  <OriginalScripts text={abbreviation.term} />
                </dt>
                <dd id={`abbreviation-${abbreviation.key}`}>
                  <OriginalScripts text={abbreviation.text} />
                  {abbreviation.note ? <small>{abbreviation.note}</small> : null}
                </dd>
              </div>
            ))}
          </dl>
          <p className="word-small-source">{text.source}</p>
        </div>
      </div>
    </>
  );
}
