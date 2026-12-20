import type { MouseEvent } from "react";

type MarkProps = {
  label: string;
  expanded: boolean;
  previewed: boolean;
  onOpen: (event: MouseEvent<HTMLButtonElement>) => void;
  onPreview: (on: boolean, byFocus: boolean) => void;
};

export function BookOpenIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </svg>
  );
}

const previewHandlers = (onPreview: MarkProps["onPreview"]) => ({
  onPointerEnter: (event: { pointerType: string }) => {
    if (event.pointerType !== "touch") onPreview(true, false);
  },
  onPointerLeave: () => onPreview(false, false),
  onFocus: (event: { currentTarget: HTMLElement }) => {
    if (event.currentTarget.matches(":focus-visible")) onPreview(true, true);
  },
  onBlur: () => onPreview(false, true),
});

export function CommentaryHeadingMark({ text, separated, ...mark }: MarkProps & { text: string; separated: boolean }) {
  return (
    <span className="inline-flex items-center gap-3.5">
      <button
        type="button"
        data-commentary-mark="heading"
        aria-expanded={mark.expanded}
        aria-label={mark.label}
        data-preview={mark.previewed || undefined}
        onClick={mark.onOpen}
        {...previewHandlers(mark.onPreview)}
        className="group/mark note-mark-in pointer-coarse:hit-44 -mx-1.5 -my-1 inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-5 px-1.5 py-1 font-ui text-ui-sm font-medium text-ink-2 transition-colors duration-150 ease-standard hover:bg-hover hover:text-ink data-preview:bg-hover data-preview:text-ink aria-expanded:text-cite"
      >
        <BookOpenIcon className="text-ink-3 transition-colors duration-150 ease-standard group-hover/mark:text-cite group-data-preview/mark:text-cite group-aria-expanded/mark:text-cite" />
        <span>{text}</span>
      </button>
      {separated ? <span aria-hidden="true" className="h-3 w-px shrink-0 bg-rule-2" /> : null}
    </span>
  );
}

export function CommentaryVerseMark(mark: MarkProps) {
  return (
    <button
      type="button"
      data-commentary-mark="verse"
      aria-expanded={mark.expanded}
      aria-label={mark.label}
      data-preview={mark.previewed || undefined}
      onClick={mark.onOpen}
      {...previewHandlers(mark.onPreview)}
      className="note-mark-in pointer-coarse:hit-44 inline-grid size-3.75 shrink-0 cursor-pointer place-items-center rounded-5 text-ink-3 transition-colors duration-150 ease-standard hover:text-cite data-preview:text-cite aria-expanded:text-cite md:absolute md:note-pen-top md:left-3 md:-translate-y-1/2"
    >
      <BookOpenIcon />
    </button>
  );
}
