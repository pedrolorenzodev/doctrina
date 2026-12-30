import { Fragment } from "react";
import type { Fragment as TextFragment, Segment } from "@doctrina/core/search-match";

const cut = "…";

export function Marked({ segments }: { segments: Segment[] }) {
  return segments.map((segment, index) =>
    segment.marked ? (
      <mark key={index} className="rounded-2 bg-mark px-px text-inherit">
        {segment.text}
      </mark>
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}

type LineProps = { fragment: TextFragment; quote: boolean; lang?: string | undefined; clamped?: boolean };

export function Line({ fragment, quote, lang, clamped = false }: LineProps) {
  return (
    <span
      lang={lang}
      className={`mt-0.75 ${clamped ? "line-clamp-5 sm:line-clamp-4" : "block"} ${quote ? "font-head text-search-quote font-light text-ink-2 italic" : "text-search-line text-ink-2"}`}
    >
      {quote ? "«" : null}
      {fragment.cutStart ? cut : null}
      <Marked segments={fragment.segments} />
      {fragment.cutEnd ? cut : null}
      {quote ? "»" : null}
    </span>
  );
}
