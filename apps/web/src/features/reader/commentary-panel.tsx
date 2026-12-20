"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { SidePanel } from "@/components/side-panel";
import type { CommentaryNote, CommentaryPiece } from "@/content/bible/commentary";
import { readerPanelFrom } from "@/features/reader/verse-panel";

export type CommentaryText = {
  mark: string;
  markLabel: string;
  source: string;
  others: string;
  pager: string;
  previous: string;
  next: string;
  width: string;
};

export type CommentaryChange = "switch" | "follow";

type CommentaryPanelProps = {
  open: boolean;
  notes: CommentaryNote[];
  openId: number | null;
  change: CommentaryChange;
  text: CommentaryText;
  closeLabel: string;
  focusOnOpen: boolean;
  edge?: ReactNode;
  onClose: () => void;
  onGo: (id: number) => void;
  onArrive: (verses: number[]) => void;
};

const easeReveal = "cubic-bezier(0.22, 1, 0.36, 1)";
const easeExit = "cubic-bezier(0.4, 0, 1, 1)";

const titleJoin = ", ";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function relatedNotes(notes: CommentaryNote[], note: CommentaryNote): CommentaryNote[] {
  const outer = notes
    .filter(
      (other) => other.id !== note.id && other.from <= note.from && other.to >= note.to && other.span >= note.span,
    )
    .sort((a, b) => b.span - a.span);
  const inner = notes
    .filter((other) => other.id !== note.id && other.from >= note.from && other.to <= note.to && other.span < note.span)
    .sort((a, b) => a.from - b.from || b.span - a.span);
  return [...outer, ...inner];
}

const plainText = (note: CommentaryNote) => (note.paragraphs[0] ?? []).map((piece) => piece.text).join("");

function Pieces({ pieces, onArrive }: { pieces: CommentaryPiece[]; onArrive: (verses: number[]) => void }) {
  return pieces.map((piece, at) => {
    const body = piece.verses ? (
      <span
        role="button"
        tabIndex={0}
        className="link-cite whitespace-nowrap"
        onClick={() => onArrive(piece.verses!)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          onArrive(piece.verses!);
        }}
      >
        {piece.text}
      </span>
    ) : (
      piece.text
    );
    return piece.italic ? <em key={at}>{body}</em> : <span key={at}>{body}</span>;
  });
}

function Chevron() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="col-start-2 row-span-2 row-start-1 text-ink-3 transition-transform duration-150 ease-standard group-hover/row:translate-x-0.5"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function CommentaryPanel({
  open,
  notes,
  openId,
  change,
  text,
  closeLabel,
  focusOnOpen,
  edge,
  onClose,
  onGo,
  onArrive,
}: CommentaryPanelProps) {
  const [shownId, setShownId] = useState(openId);
  const shown = useRef(openId);
  const body = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);

  useLayoutEffect(() => {
    const previous = notes.find((note) => note.id === shown.current) ?? null;
    const next = notes.find((note) => note.id === openId) ?? null;
    const opening = open && !wasOpen.current;
    wasOpen.current = open;
    if (!next || next.id === shown.current) return;
    const element = body.current;
    const show = (sync: boolean) => {
      shown.current = next.id;
      if (sync) flushSync(() => setShownId(next.id));
      else setShownId(next.id);
      if (scroller.current) scroller.current.scrollTop = 0;
    };
    if (opening || !open || !previous || !element || reducedMotion()) {
      element?.getAnimations().forEach((animation) => animation.cancel());
      show(false);
      return;
    }
    element.getAnimations().forEach((animation) => animation.cancel());
    if (change === "follow") {
      element
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, easing: "ease-out", fill: "forwards" })
        .finished.then(
          () => {
            show(true);
            element.getAnimations().forEach((animation) => animation.cancel());
            element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
          },
          () => undefined,
        );
      return;
    }
    const direction = next.from < previous.from || (next.from === previous.from && next.span > previous.span) ? -1 : 1;
    element
      .animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: `translateX(${-direction * 16}px)` },
        ],
        {
          duration: 140,
          easing: easeExit,
          fill: "forwards",
        },
      )
      .finished.then(
        () => {
          show(true);
          element.getAnimations().forEach((animation) => animation.cancel());
          element.animate(
            [
              { opacity: 0.001, transform: `translateX(${direction * 16}px)` },
              { opacity: 1, transform: "none" },
            ],
            { duration: 260, easing: easeReveal, fill: "backwards" },
          );
        },
        () => undefined,
      );
  }, [open, openId, notes, change]);

  const note = notes.find((candidate) => candidate.id === shownId) ?? null;
  const related = note ? relatedNotes(notes, note) : [];
  const anchored = notes.filter((candidate) => candidate.anchor !== null);
  const at = note ? anchored.findIndex((candidate) => candidate.id === note.id) : -1;
  const previous = at > 0 ? anchored[at - 1] : null;
  const following = at >= 0 && at < anchored.length - 1 ? anchored[at + 1] : null;

  return (
    <SidePanel
      open={open}
      label={text.source}
      title={note?.reference ?? ""}
      closeLabel={closeLabel}
      onClose={onClose}
      variant="reference"
      from={readerPanelFrom}
      focusOnOpen={focusOnOpen}
      edge={edge}
      scrollRef={scroller}
    >
      <div ref={body} data-commentary-body={note?.id} className="pb-2">
        {note ? (
          <>
            <p className="mb-2.5 font-ui text-label leading-commentary-label font-medium text-ink-3">{text.source}</p>
            {note.title ? (
              <h3 className="mt-0 mb-3 font-head text-section-heading font-medium text-ink">{note.title}</h3>
            ) : null}
            <div lang="es" className="font-body text-commentary font-light text-ink-2 [&>p+p]:mt-commentary-paragraph">
              {note.paragraphs.map((pieces, index) => (
                <p key={index} className="m-0">
                  <Pieces pieces={pieces} onArrive={onArrive} />
                </p>
              ))}
            </div>
            {related.length > 0 ? (
              <section className="mt-7">
                <h4 className="mb-2 font-ui text-label leading-commentary-label font-medium text-ink-3">
                  {text.others}
                </h4>
                <ul className="m-0 list-none border-b border-rule p-0">
                  {related.map((other) => (
                    <li key={other.id}>
                      <button
                        type="button"
                        onClick={() => onGo(other.id)}
                        className="group/row -mx-1.5 grid w-bleed-1-5 cursor-pointer grid-cols-phone items-center gap-x-2.5 rounded-6 border-t border-rule px-1.5 pt-2.5 pb-2.75 text-left transition-colors duration-150 ease-standard hover:bg-hover"
                      >
                        <span className="font-ui text-commentary-row font-medium text-ink">
                          {other.reference}
                          {other.title ? (
                            <span className="font-normal text-ink-3">{titleJoin + other.title}</span>
                          ) : null}
                        </span>
                        <span className="col-start-1 truncate font-ui text-note-line text-ink-3">
                          {plainText(other)}
                        </span>
                        <Chevron />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {previous || following ? (
              <nav aria-label={text.pager} className="mt-7 grid grid-cols-2 gap-3">
                {previous ? (
                  <button
                    type="button"
                    onClick={() => onGo(previous.id)}
                    className="cursor-pointer rounded-6 border border-rule px-3.5 pt-3 pb-3.25 text-left transition-colors duration-150 ease-standard hover:border-rule-2 hover:bg-hover"
                  >
                    <span className="block font-ui text-neighbor-label text-ink-3">{text.previous}</span>
                    <span className="mt-0.5 block font-body text-neighbor-title text-ink">{previous.reference}</span>
                  </button>
                ) : null}
                {following ? (
                  <button
                    type="button"
                    onClick={() => onGo(following.id)}
                    className="col-start-2 cursor-pointer rounded-6 border border-rule px-3.5 pt-3 pb-3.25 text-right transition-colors duration-150 ease-standard hover:border-rule-2 hover:bg-hover"
                  >
                    <span className="block font-ui text-neighbor-label text-ink-3">{text.next}</span>
                    <span className="mt-0.5 block font-body text-neighbor-title text-ink">{following.reference}</span>
                  </button>
                ) : null}
              </nav>
            ) : null}
          </>
        ) : null}
      </div>
    </SidePanel>
  );
}
