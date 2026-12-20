"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChapterCommentary, CommentaryNote } from "@/content/bible/commentary";
import { CommentaryHeadingMark, CommentaryVerseMark } from "@/features/reader/commentary-marks";
import { CommentaryPanel, type CommentaryChange, type CommentaryText } from "@/features/reader/commentary-panel";
import { showCommentaryRange } from "@/features/reader/commentary-range";
import { barsBottom, bringIntoView, visibleBottom } from "@/features/reader/commentary-scroll";
import { commentaryResizedEvent, useCommentaryWidth } from "@/features/reader/commentary-width";
import { getOpenCommentary, setOpenCommentary, useOpenCommentary } from "@/features/reader/commentary-store";
import { markArrival } from "@/lib/arrival-mark";
import { scrollIsQuiet } from "@/lib/scroll";

type UseCommentaryOptions = {
  commentary: ChapterCommentary | null;
  chapterKey: string;
  verseIds: number[];
  idPrefix: string;
  textRoot: React.RefObject<HTMLDivElement | null>;
  text: CommentaryText;
  closeLabel: string;
  onOpen: () => void;
  layoutKey: string;
};

const followDelayMs = 150;
const followLine = 0.35;
const seenMarginPx = 8;

const panelElement = () => document.querySelector<HTMLElement>("[data-commentary-body]")?.closest("aside") ?? null;

export function useCommentary({
  commentary,
  chapterKey,
  verseIds,
  idPrefix,
  textRoot,
  text,
  closeLabel,
  onOpen,
  layoutKey,
}: UseCommentaryOptions) {
  const notes = useMemo(() => commentary?.notes ?? [], [commentary]);
  const openId = useOpenCommentary(chapterKey);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [byKeyboard, setByKeyboard] = useState(false);
  const [change, setChange] = useState<CommentaryChange>("switch");
  const opener = useRef<HTMLElement | null>(null);
  const { edge } = useCommentaryWidth(openId !== null, layoutKey, text.width);
  const latest = useRef({ notes, openId, verseIds });
  useEffect(() => {
    latest.current = { notes, openId, verseIds };
  });

  const verseElement = useCallback(
    (id: number | undefined) => (id === undefined ? null : document.getElementById(`${idPrefix}v-${id}`)),
    [idPrefix],
  );
  const coveredIds = useCallback((note: CommentaryNote) => latest.current.verseIds.slice(note.from, note.to + 1), []);
  const anchorElement = useCallback(
    (note: CommentaryNote) => {
      const verse = verseElement(note.anchor ?? undefined) ?? verseElement(coveredIds(note)[0]);
      if (note.mark !== "heading" || !verse) return verse;
      for (let node = verse.previousElementSibling; node; node = node.previousElementSibling) {
        if (node.matches("h3[data-section-heading]")) return node as HTMLElement;
        if (node.matches("p[id]")) break;
      }
      return verse;
    },
    [verseElement, coveredIds],
  );

  const shownRangeId = previewId ?? openId;
  useEffect(() => {
    const note = notes.find((candidate) => candidate.id === shownRangeId);
    showCommentaryRange(textRoot.current, idPrefix, note ? coveredIds(note) : null);
  }, [shownRangeId, notes, textRoot, idPrefix, coveredIds]);

  const close = useCallback(() => {
    if (getOpenCommentary()?.chapter !== chapterKey) return;
    setOpenCommentary(null);
    const back = opener.current;
    if (back && document.contains(back)) back.focus({ preventScroll: true });
  }, [chapterKey]);

  const go = useCallback(
    (id: number, how: CommentaryChange) => {
      const note = latest.current.notes.find((candidate) => candidate.id === id);
      if (!note) return;
      setChange(how);
      setOpenCommentary({ chapter: chapterKey, id });
      if (how === "switch" && note.anchor !== null) bringIntoView(anchorElement(note), panelElement());
    },
    [chapterKey, anchorElement],
  );

  const open = (note: CommentaryNote, element: HTMLElement, keyboard: boolean) => {
    if (openId === note.id) {
      close();
      return;
    }
    if (openId !== null) {
      go(note.id, "switch");
      return;
    }
    opener.current = element;
    setByKeyboard(keyboard);
    setChange("switch");
    onOpen();
    setOpenCommentary({ chapter: chapterKey, id: note.id });
    requestAnimationFrame(() => requestAnimationFrame(() => bringIntoView(anchorElement(note), panelElement())));
  };

  useEffect(() => {
    if (openId === null) return;
    let timer = 0;
    const current = () => latest.current.notes.find((candidate) => candidate.id === latest.current.openId);
    const inView = (note: CommentaryNote) => {
      const bottom = visibleBottom(panelElement());
      const top = barsBottom();
      const seen = (element: Element | null) => {
        const rect = element?.getBoundingClientRect();
        return Boolean(rect && rect.bottom > top + seenMarginPx && rect.top < bottom - seenMarginPx);
      };
      if (coveredIds(note).some((id) => seen(verseElement(id)))) return true;
      const anchor = anchorElement(note);
      if (!anchor || anchor === verseElement(note.anchor ?? undefined)) return false;
      const rect = anchor.getBoundingClientRect();
      return rect.bottom > top && rect.top < bottom;
    };
    const follow = () => {
      const { notes: list, openId: open, verseIds: ids } = latest.current;
      const note = current();
      if (!note || inView(note)) return;
      const bottom = visibleBottom(panelElement());
      const top = barsBottom();
      const line = top + (bottom - top) * followLine;
      const at = ids.findIndex((id) => (verseElement(id)?.getBoundingClientRect().bottom ?? -1) >= line);
      if (at < 0) return;
      const inner = list
        .filter((candidate) => candidate.anchor !== null && candidate.from <= at && candidate.to >= at)
        .sort((a, b) => a.span - b.span)[0];
      if (inner && inner.id !== open) go(inner.id, "follow");
    };
    const onScroll = () => {
      clearTimeout(timer);
      if (scrollIsQuiet() || "resizing" in document.documentElement.dataset) return;
      timer = window.setTimeout(follow, followDelayMs);
    };
    const onResized = () => {
      clearTimeout(timer);
      const note = current();
      if (note && !inView(note)) bringIntoView(anchorElement(note), panelElement(), true);
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener(commentaryResizedEvent, onResized);
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", onScroll);
      removeEventListener(commentaryResizedEvent, onResized);
    };
  }, [openId, coveredIds, verseElement, anchorElement, go]);

  const arrive = useCallback(
    (ids: number[]) => {
      const elements = ids.flatMap((id) => {
        const element = verseElement(id);
        return element ? [element] : [];
      });
      if (elements.length === 0) return;
      bringIntoView(elements[0]!, panelElement(), true);
      markArrival(elements);
    },
    [verseElement],
  );

  const preview = (id: number) => (on: boolean) =>
    setPreviewId((current) => (on ? id : current === id ? null : current));
  const markProps = (note: CommentaryNote) => ({
    label: text.markLabel.replace("{reference}", note.reference),
    expanded: openId === note.id,
    previewed: previewId === note.id,
    onOpen: (event: React.MouseEvent<HTMLButtonElement>) => open(note, event.currentTarget, event.detail === 0),
    onPreview: preview(note.id),
  });
  const headingMarkOf = (verse: number, separated: boolean) => {
    const note = notes.find((candidate) => candidate.mark === "heading" && candidate.anchor === verse);
    return note ? <CommentaryHeadingMark text={text.mark} separated={separated} {...markProps(note)} /> : null;
  };
  const verseMarkOf = (verse: number) => {
    const note = notes.find((candidate) => candidate.mark === "verse" && candidate.anchor === verse);
    return note ? <CommentaryVerseMark {...markProps(note)} /> : null;
  };

  const panel = commentary ? (
    <CommentaryPanel
      open={openId !== null}
      notes={notes}
      openId={openId}
      change={change}
      text={text}
      closeLabel={closeLabel}
      focusOnOpen={byKeyboard}
      edge={edge}
      onClose={close}
      onGo={(id) => go(id, "switch")}
      onArrive={arrive}
    />
  ) : null;

  return { openId, close, headingMarkOf, verseMarkOf, panel };
}
