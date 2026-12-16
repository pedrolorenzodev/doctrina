"use client";

import { type RefObject, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  animateHeight,
  type ChipModel,
  type ChipText,
  collapseChips,
  renderChips,
} from "@/features/shell/lookup-chips";

export type LookupBlockText = ChipText & {
  enter: string;
  tab: string;
  tabEdit: string;
  open: string;
  complete: string;
  edit: string;
};

export type LookupAction = { act: "open" | "tab" | "select" | "remove"; index: number };

type LookupBlockProps = {
  chips: ChipModel[] | null;
  preview: boolean;
  canOpen: boolean;
  canTab: boolean;
  tabMode: "complete" | "edit";
  live: string;
  text: LookupBlockText;
  onAction: (action: LookupAction) => void;
  blockRef: RefObject<HTMLDivElement | null>;
};

const coarseQuery = "(pointer: coarse)";

function subscribeCoarse(listener: () => void) {
  const query = matchMedia(coarseQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function LookupBlock({
  chips,
  preview,
  canOpen,
  canTab,
  tabMode,
  live,
  text,
  onAction,
  blockRef,
}: LookupBlockProps) {
  const block = blockRef;
  const list = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const touch = useSyncExternalStore(
    subscribeCoarse,
    () => matchMedia(coarseQuery).matches,
    () => false,
  );
  useLayoutEffect(() => {
    const element = block.current;
    const chipList = list.current;
    if (!element || !chipList) return;
    const empty = !chips || chips.length === 0;
    animateHeight(element, () => {
      element.toggleAttribute("data-empty", empty);
      renderChips(chipList, collapseChips(chips ?? [], expanded), text, preview);
    });
  }, [block, chips, expanded, preview, text]);

  const tabLabel = tabMode === "edit" ? (touch ? text.edit : text.tabEdit) : touch ? text.complete : text.tab;
  return (
    <div
      ref={block}
      data-empty=""
      className="h-0 flex-none lookup-block"
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest(".lk-key, .lk-chip button")) event.preventDefault();
      }}
      onClick={(event) => {
        const target = (event.target as HTMLElement).closest<HTMLElement>("[data-act]");
        if (!target || !list.current?.contains(target)) return;
        const act = target.dataset.act;
        const index = Number(target.dataset.index ?? -1);
        if (act === "more") setExpanded((open) => !open);
        else if (act === "select" || act === "remove") onAction({ act, index });
      }}
    >
      <div className="lk-in">
        <div className="lk-hint">
          <button
            type="button"
            className="lk-key"
            data-hint="open"
            disabled={!canOpen}
            onClick={() => onAction({ act: "open", index: -1 })}
          >
            {touch ? text.open : text.enter}
          </button>
          <button
            type="button"
            className="lk-key"
            data-hint="tab"
            disabled={!canTab}
            onClick={() => onAction({ act: "tab", index: -1 })}
          >
            {tabLabel}
          </button>
        </div>
        <div ref={list} className="lk-chips" role="list" />
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {live}
      </span>
    </div>
  );
}
