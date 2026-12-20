"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { folderNameLimit } from "@doctrina/core/folders";
import { easeReveal, prefersReducedMotion } from "@/lib/branch-motion";
import { escapePriority, registerEscape } from "@/lib/escape-stack";

export type FolderMenuOption = { id: string; name: string };

type FolderMenuText = { title?: string; label: string; newFolder: string; newFolderName: string; create: string };

type FolderMenuProps = {
  anchor: HTMLElement;
  mode: "checklist" | "radio" | "actions";
  initialName?: string;
  options: FolderMenuOption[];
  checked: string[];
  text: FolderMenuText;
  closing: boolean;
  onPick: (id: string) => void;
  onCreate: (name: string) => void;
  onDismiss: (refocus: boolean) => void;
  onClosed: () => void;
};

const edge = 12;
const menuWidth = 272;
const roomBelow = { checklist: 380, radio: 330, actions: 200 } as const;

function placeOf(anchor: HTMLElement, mode: FolderMenuProps["mode"]) {
  const box = anchor.getBoundingClientRect();
  return {
    left: Math.max(edge, Math.min(box.left, innerWidth - menuWidth - edge)),
    top: Math.min(box.bottom + 4, innerHeight - roomBelow[mode]),
  };
}

function Check({ small = false }: { small?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
      className={small ? "size-2.75" : undefined}
    >
      <path d="m3 7.5 2.6 2.6L11 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FolderMenu({
  anchor,
  mode,
  initialName = "",
  options,
  checked,
  text,
  closing,
  onPick,
  onCreate,
  onDismiss,
  onClosed,
}: FolderMenuProps) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(() => placeOf(anchor, mode));
  const [name, setName] = useState(initialName);
  const latest = useRef({ onDismiss, onClosed });

  useEffect(() => {
    latest.current = { onDismiss, onClosed };
  });

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const field = element.querySelector("input");
    if (mode === "actions" && field) {
      field.focus({ preventScroll: true });
      field.select();
    } else
      (element.querySelector<HTMLElement>("[data-pick]") ?? field)?.focus({
        preventScroll: true,
      });
    if (prefersReducedMotion()) return;
    element.animate(
      [
        { opacity: 0, transform: "translateY(-4px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 200, easing: easeReveal },
    );
    element.querySelectorAll("[data-pick]").forEach((option, index) =>
      option.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 200,
        delay: 40 + Math.min(index, 8) * 20,
        easing: "ease-out",
        fill: "backwards",
      }),
    );
  }, [mode]);

  useEffect(() => {
    if (!closing) return;
    const element = box.current;
    if (!element || prefersReducedMotion()) {
      latest.current.onClosed();
      return;
    }
    const fade = element.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 120,
      easing: "ease-in",
      fill: "forwards",
    });
    fade.finished.then(
      () => latest.current.onClosed(),
      () => undefined,
    );
    return () => fade.cancel();
  }, [closing]);

  useEffect(() => {
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPlace(placeOf(anchor, mode)));
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (box.current?.contains(target) || anchor.contains(target)) return;
      latest.current.onDismiss(false);
    };
    const release = registerEscape(escapePriority.menu, () => latest.current.onDismiss(true));
    addEventListener("scroll", follow, { passive: true, capture: true });
    addEventListener("resize", follow);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      cancelAnimationFrame(frame);
      release();
      removeEventListener("scroll", follow, { capture: true });
      removeEventListener("resize", follow);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, [anchor, mode]);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    const step = steps[event.key];
    if (step === undefined) return;
    const picks = [...(box.current?.querySelectorAll<HTMLElement>("[data-pick]") ?? [])];
    if (picks.length === 0) return;
    event.preventDefault();
    const at = picks.indexOf(document.activeElement as HTMLElement);
    picks[(at + step + picks.length) % picks.length]?.focus({ preventScroll: true });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    if (mode !== "actions") setName("");
  };

  return createPortal(
    <div
      ref={box}
      role={mode === "checklist" ? "group" : "menu"}
      aria-label={text.label}
      data-folder-menu={mode}
      onKeyDown={move}
      style={{ "--menu-left": `${place.left}px`, "--menu-top": `${place.top}px` } as React.CSSProperties}
      className="fixed top-(--menu-top) left-(--menu-left) z-60 w-68 max-w-menu overflow-hidden rounded-8 border border-rule-2 bg-panel p-1.5 font-ui shadow-floating"
    >
      {text.title ? <p className="mx-1.5 mt-0.5 mb-1 text-label font-medium text-ink-3">{text.title}</p> : null}
      <div>
        {options.map((option) => {
          const on = checked.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              role={mode === "radio" ? "menuitemradio" : mode === "actions" ? "menuitem" : "menuitemcheckbox"}
              aria-checked={mode === "actions" ? undefined : on}
              data-pick={option.id}
              onClick={() => onPick(option.id)}
              className="group/opt flex min-h-8.5 w-full cursor-pointer items-center gap-2 rounded-6 px-2 text-left text-picker-option leading-natural text-ink-2 transition-colors duration-150 ease-standard outline-none hover:bg-hover hover:text-ink focus-visible:bg-hover focus-visible:text-ink aria-checked:font-medium aria-checked:text-ink pointer-coarse:min-h-11"
            >
              {mode === "checklist" ? (
                <>
                  <span className="grid size-4 flex-none place-items-center rounded-4 border border-rule-2 bg-card text-transparent transition-colors duration-150 ease-standard group-aria-checked/opt:border-ink group-aria-checked/opt:bg-ink group-aria-checked/opt:text-bg">
                    <Check small />
                  </span>
                  <span>{option.name}</span>
                </>
              ) : mode === "actions" ? (
                <span>{option.name}</span>
              ) : (
                <>
                  <span>{option.name}</span>
                  <span className="ml-auto opacity-0 transition-opacity duration-150 ease-standard group-aria-checked/opt:opacity-100">
                    <Check />
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <form onSubmit={submit} className="mt-1 flex items-center gap-1.5 border-t border-rule px-0.5 pt-1.5 pb-0.5">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={text.newFolderName}
          placeholder={text.newFolder}
          autoComplete="off"
          maxLength={folderNameLimit}
          className="h-8.5 min-w-0 flex-1 rounded-6 border border-rule-2 bg-card px-2 text-picker-option text-ink outline-0 placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent pointer-coarse:h-11"
        />
        <button
          type="submit"
          disabled={!name.trim() || (mode === "actions" && name.trim() === initialName)}
          className="min-h-8.5 cursor-pointer rounded-6 border border-rule-2 bg-card px-2.5 text-btn font-medium text-ink transition-colors duration-150 ease-standard hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-card pointer-coarse:min-h-11"
        >
          {text.create}
        </button>
      </form>
    </div>,
    document.body,
  );
}
