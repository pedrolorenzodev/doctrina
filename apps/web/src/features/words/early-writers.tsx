import { RevealList } from "@/components/reveal-list";
import type { DebateView } from "@/content/get-word-study";

export function EarlyWriters({ early }: { early: DebateView["early"] }) {
  return (
    <div>
      <RevealList as="ol" className="word-early">
        {early.writers.map((writer) => (
          <li key={writer.who}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5">
              <span className="word-early-name">
                {writer.who}
                <span>{writer.work}</span>
              </span>
              {writer.date ? (
                <span className="date-mark font-ui text-meta tabular-nums text-ink-3">{writer.date}</span>
              ) : null}
            </div>
            {writer.dateNote ? <p className="m-0 mt-0.5 text-meta text-ink-3">{writer.dateNote}</p> : null}
            {writer.quotes.map((quote) => (
              <blockquote key={quote.text}>
                <span className="guillemets">{quote.text}</span>
                {quote.locator ? (
                  <span className="mt-1 block font-ui text-ui-sm leading-normal font-normal text-ink-3 not-italic">
                    {quote.locator}
                  </span>
                ) : null}
              </blockquote>
            ))}
            <p className="m-0 mt-2.5 ml-7.5 text-ui-2xs leading-normal text-ink-3">{writer.edition}</p>
          </li>
        ))}
      </RevealList>
      <p className="word-small-source">{early.note}</p>
    </div>
  );
}
