import { OriginalScripts } from "@/components/original-scripts";
import { RevealList } from "@/components/reveal-list";
import type { DebateView, StudyQuote } from "@/content/get-word-study";
import type { GlossaryTradition } from "@/content/get-glossary";

type WordReadingsProps = {
  readings: DebateView["readings"];
  traditionNames: Record<GlossaryTradition, string>;
  aiLabel: string;
};

function Source({
  quote,
  aiLabel,
  link,
}: {
  quote: StudyQuote;
  aiLabel: string;
  link?: { href: string; label: string };
}) {
  return (
    <>
      <p className="m-0 mt-2 text-meta text-ink-3">
        {quote.source}
        {link ? (
          <>
            {" "}
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="link-page mark-external text-ink-3"
            >
              {link.label}
            </a>
          </>
        ) : null}
      </p>
      {quote.aiTranslated ? <p className="m-0 mt-1 text-ui-2xs leading-normal text-ink-3">{aiLabel}</p> : null}
    </>
  );
}

export function WordReadings({ readings, traditionNames, aiLabel }: WordReadingsProps) {
  return (
    <div>
      <RevealList as="ol" className="word-readings">
        {readings.rows.map((row) => (
          <li key={row.name}>
            <b>{row.name}</b>
            <span>{row.label}</span>
          </li>
        ))}
      </RevealList>
      <p className="word-small-source">{readings.rowsSource}</p>
      <div className="word-traditions">
        {readings.traditions.map((entry) => (
          <section key={entry.tradition}>
            <p className="word-tradition-name">{traditionNames[entry.tradition]}</p>
            <blockquote className="m-0 font-head text-quote font-light text-ink italic guillemets opsz-24">
              {entry.quote.text}
            </blockquote>
            <Source quote={entry.quote} aiLabel={aiLabel} {...(entry.link ? { link: entry.link } : {})} />
            {entry.note ? <p className="word-tradition-note">{entry.note}</p> : null}
            {entry.more ? (
              <>
                <p className="word-tradition-more">{entry.more.text}</p>
                <Source quote={entry.more} aiLabel={aiLabel} />
              </>
            ) : null}
          </section>
        ))}
      </div>
      <p className="word-silent">{readings.silent}</p>
      <p className="word-author">
        <span className="block word-small-label">{readings.author.label}</span>
        <em className="guillemets">{readings.author.quote.text}</em>
        <span className="mt-1.5 block font-ui text-meta font-normal text-ink-3">{readings.author.quote.source}</span>
        {readings.author.quote.aiTranslated ? (
          <span className="mt-0.5 block font-ui text-ui-2xs leading-normal font-normal text-ink-3">{aiLabel}</span>
        ) : null}
      </p>
      <div className="word-lexicon-opinion">
        <p className="word-small-label">{readings.lexicon.label}</p>
        <p>
          <OriginalScripts text={readings.lexicon.text} />
        </p>
      </div>
    </div>
  );
}
