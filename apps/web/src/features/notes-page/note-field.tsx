"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { easeReveal, prefersReducedMotion } from "@/lib/branch-motion";

type NoteFieldProps = {
  ref?: Ref<HTMLTextAreaElement>;
  text: string;
  label: string;
  savedLabel: string;
  onSave: (text: string) => void;
  onFocus: () => void;
  onLeave: (text: string) => void;
};

const saveDelayMs = 400;
const growMs = 380;
const zeroWidthSpace = "\u200b";

export function NoteField({ ref, text, label, savedLabel, onSave, onFocus, onLeave }: NoteFieldProps) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const timer = useRef(0);
  const [value, setValue] = useState(text);
  const [focused, setFocused] = useState(false);
  const [saved, setSaved] = useState(false);
  const [shown, setShown] = useState(text);
  const latest = useRef({ value, dirty: false, onSave });

  if (!focused && text !== shown) {
    setShown(text);
    setValue(text);
  }

  useEffect(() => {
    latest.current.value = value;
    latest.current.onSave = onSave;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!latest.current.dirty) return;
    latest.current.dirty = false;
    if (latest.current.value.trim() !== "") latest.current.onSave(latest.current.value);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  const height = useRef<number | null>(null);

  useLayoutEffect(() => {
    const outer = box.current;
    if (!outer) return;
    const running = outer.getAnimations();
    const visual = outer.getBoundingClientRect().height;
    running.forEach((animation) => animation.cancel());
    const from = running.length > 0 ? visual : height.current;
    const to = outer.getBoundingClientRect().height;
    height.current = to;
    if (from === null || !focused || Math.abs(to - from) < 0.5 || prefersReducedMotion()) return;
    outer.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: growMs, easing: easeReveal });
  }, [value, focused]);

  const change = (next: string) => {
    setValue(next);
    setSaved(false);
    latest.current.dirty = true;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      latest.current.dirty = false;
      if (next.trim() === "") return;
      latest.current.onSave(next);
      setSaved(true);
    }, saveDelayMs);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" || (event.key === "Enter" && (event.metaKey || event.ctrlKey))) {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.blur();
    }
  };

  return (
    <div
      ref={box}
      data-note-box=""
      className="pointer-events-auto relative z-1 overflow-hidden rounded-8 border border-rule bg-card px-3.5 py-3 transition-colors duration-150 ease-standard hover:border-rule-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent max-[720px]:-order-1"
    >
      <p
        aria-hidden="true"
        className="invisible m-0 font-body text-item-note font-normal whitespace-pre-wrap wrap-break-word"
      >
        {value.endsWith("\n") || value === "" ? `${value}${zeroWidthSpace}` : value}
      </p>
      <textarea
        ref={(element) => {
          field.current = element;
          if (typeof ref === "function") ref(element);
          else if (ref) ref.current = element;
        }}
        value={value}
        rows={1}
        aria-label={label}
        data-bare-focus=""
        spellCheck
        onChange={(event) => change(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFocused(true);
          onFocus();
        }}
        onBlur={() => {
          flush();
          setFocused(false);
          setSaved(false);
          onLeave(latest.current.value);
        }}
        className="absolute inset-x-3.5 inset-y-3 block resize-none overflow-hidden border-0 bg-transparent p-0 font-body text-item-note font-normal whitespace-pre-wrap text-ink outline-none wrap-break-word"
      />
      <span role="status" className="sr-only">
        {saved ? savedLabel : ""}
      </span>
    </div>
  );
}
