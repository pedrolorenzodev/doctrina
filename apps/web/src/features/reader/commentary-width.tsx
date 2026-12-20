"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { sidePanelBreakpoints } from "@/components/side-panel";

export const commentaryWidthKey = "doctrina-commentary-width";

export const commentaryResizedEvent = "doctrina:commentary-resized";

const widthProperty = "--spacing-panel";
const largestPx = 800;
const roomGapPx = 24;
const readingEms = 25;
const sideColumnEms = 16;
const sideGapPx = 40;
const keyStepPx = 16;
const bigKeyStepPx = 64;
const settleMs = 360;
const settleEase = (t: number) => 1 - (1 - t) ** 3;

function cssPx(element: Element, property: string): number {
  return parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;
}

function smallestWidth(): number {
  return cssPx(document.documentElement, widthProperty) || 380;
}

export function largestWidth(): number {
  const root = document.documentElement;
  const smallest = smallestWidth();
  const content = document.getElementById("content");
  if (!content || !matchMedia(sidePanelBreakpoints.xl).matches) return smallest;
  const tree = root.dataset.tree === "closed" ? 0 : cssPx(root, "--spacing-sidebar");
  const em = cssPx(root, "--text-reader") || 19;
  const side = document.querySelector('[data-chapter-text][data-second="side"]') !== null;
  const reading = side ? 2 * sideColumnEms * em + sideGapPx : readingEms * em;
  const room = root.clientWidth - tree - parseFloat(getComputedStyle(content).paddingLeft) - roomGapPx - reading;
  return Math.max(smallest, Math.min(largestPx, Math.floor(room)));
}

function storedWidth(): number | null {
  try {
    const value = Number(localStorage.getItem(commentaryWidthKey));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function storeWidth(value: number | null): void {
  try {
    if (value === null) localStorage.removeItem(commentaryWidthKey);
    else localStorage.setItem(commentaryWidthKey, String(Math.round(value)));
  } catch {
    return;
  }
}

type EdgeState = { now: number; min: number; max: number };

export function useCommentaryWidth(open: boolean, layoutKey: string, label: string) {
  const edge = useRef<HTMLDivElement>(null);
  const applied = useRef<number | null>(null);
  const wanted = useRef<number | null>(null);
  const frame = useRef(0);
  const settle = useRef(0);
  const [state, setState] = useState<EdgeState>({ now: 380, min: 380, max: 380 });
  const [dragging, setDragging] = useState(false);

  const write = useCallback((value: number | null) => {
    const panel = edge.current?.parentElement;
    const content = document.getElementById("content");
    applied.current = value;
    for (const element of [panel, content]) {
      if (!element) continue;
      if (value === null) element.style.removeProperty(widthProperty);
      else element.style.setProperty(widthProperty, `${value}px`);
    }
  }, []);

  const fit = useCallback(
    (animate: boolean) => {
      const min = smallestWidth();
      const max = largestWidth();
      const target = Math.min(max, Math.max(min, wanted.current ?? min));
      setState({ now: target, min, max });
      cancelAnimationFrame(settle.current);
      const from = applied.current ?? target;
      if (!animate || Math.abs(from - target) < 1 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        write(target === min ? null : target);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / settleMs);
        write(from + (target - from) * settleEase(progress));
        if (progress < 1) settle.current = requestAnimationFrame(step);
        else write(target === min ? null : target);
      };
      settle.current = requestAnimationFrame(step);
    },
    [write],
  );

  useLayoutEffect(() => {
    if (!open) return;
    wanted.current = storedWidth();
    fit(false);
    return () => {
      cancelAnimationFrame(settle.current);
      const content = document.getElementById("content");
      content?.style.removeProperty(widthProperty);
    };
  }, [open, fit]);

  useEffect(() => {
    if (!open) return;
    fit(false);
  }, [open, layoutKey, fit]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => fit(false);
    const watcher = new MutationObserver(() => fit(true));
    watcher.observe(document.documentElement, { attributeFilter: ["data-tree", "data-reader-wider"] });
    const sizes = new MutationObserver(() => {
      const max = largestWidth();
      if ((applied.current ?? smallestWidth()) > max || max !== state.max) fit(false);
    });
    sizes.observe(document.documentElement, { attributeFilter: ["style"] });
    addEventListener("resize", onResize);
    return () => {
      watcher.disconnect();
      sizes.disconnect();
      removeEventListener("resize", onResize);
    };
  }, [open, fit, state.max]);

  const choose = (value: number, remember: boolean) => {
    const min = smallestWidth();
    const max = largestWidth();
    const next = Math.min(max, Math.max(min, value));
    wanted.current = next;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    write(next === min ? null : next);
    setState({ now: next, min, max });
    if (remember) storeWidth(next === min ? null : next);
    requestAnimationFrame(() => requestAnimationFrame(() => dispatchEvent(new Event(commentaryResizedEvent))));
  };

  const drag = useRef<{ x: number; width: number; min: number; max: number; latest: number } | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const width = edge.current?.parentElement?.getBoundingClientRect().width ?? smallestWidth();
    drag.current = { x: event.clientX, width, min: smallestWidth(), max: largestWidth(), latest: width };
    document.documentElement.dataset.resizing = "";
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const value = Math.min(current.max, Math.max(current.min, current.width + current.x - event.clientX));
    if (value === current.latest) return;
    current.latest = value;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const latest = drag.current?.latest ?? value;
      write(latest);
    });
  };
  const endDrag = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    delete document.documentElement.dataset.resizing;
    setDragging(false);
    choose(current.latest, true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? bigKeyStepPx : keyStepPx;
    const now = applied.current ?? smallestWidth();
    const moves: Record<string, number> = {
      ArrowLeft: now + step,
      ArrowUp: now + step,
      ArrowRight: now - step,
      ArrowDown: now - step,
      Home: smallestWidth(),
      End: largestWidth(),
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next, true);
  };

  const resizable = state.max > state.min;
  const element = (
    <div
      ref={edge}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(state.now)}
      aria-valuemin={Math.round(state.min)}
      aria-valuemax={Math.round(state.max)}
      tabIndex={resizable ? 0 : -1}
      data-resizable={resizable || undefined}
      data-dragging={dragging || undefined}
      onPointerDown={resizable ? onPointerDown : undefined}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onDoubleClick={() => choose(smallestWidth(), true)}
      onKeyDown={onKeyDown}
      className="group/edge absolute top-0 bottom-0 -left-1.25 z-2 hidden w-2.5 touch-none outline-none select-none data-resizable:cursor-col-resize xl:data-resizable:block"
    >
      <span
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-1 w-0.5 bg-rule-2 opacity-0 transition-opacity duration-150 ease-standard group-hover/edge:opacity-100 group-hover/edge:delay-100 group-focus-visible/edge:bg-accent group-focus-visible/edge:opacity-100 group-data-dragging/edge:bg-ink-3 group-data-dragging/edge:opacity-100 group-data-dragging/edge:delay-0"
      />
    </div>
  );
  return { edge: element };
}
