import Link from "next/link";
import { OriginalScripts } from "@/components/original-scripts";
import { RevealList } from "@/components/reveal-list";
import type { DebateView } from "@/content/get-word-study";
import { VerseQuote } from "@/features/words/verse-quote";

type WordLanguageDataProps = {
  language: DebateView["language"];
  text: { inVerses: string; once: string; times: string };
};

export function WordLanguageData({ language, text }: WordLanguageDataProps) {
  return (
    <div>
      <p className="word-prose">
        <OriginalScripts text={language.lead} />
      </p>
      <div className="word-bars">
        {language.bars.map((bar) => (
          <Link key={bar.id} href={bar.href} {...(bar.key ? { "data-key": "" } : {})}>
            <span>{bar.label}</span>
            <i style={{ "--bar": `${bar.share}%` } as React.CSSProperties} />
            <b>{bar.n}</b>
            <small>{text.inVerses.replace("{n}", String(bar.verses))}</small>
          </Link>
        ))}
      </div>
      <p className="word-small-source">
        <OriginalScripts text={language.barsSource} />
      </p>
      <h3 className="word-subheading">
        <OriginalScripts text={language.examplesTitle} />
      </h3>
      <RevealList as="ul" className="word-verse-list">
        {language.examples.map((example) => (
          <li key={example.href}>
            <q>{example.text}</q>
            <p className="m-0 mt-1.5 text-ui-sm leading-normal">
              <Link href={example.href} className="link-page whitespace-nowrap">
                {example.reference}
              </Link>
            </p>
            <p className="word-example-note">{example.note}</p>
          </li>
        ))}
      </RevealList>
      {language.notes.map((note) => (
        <p key={note} className="word-prose">
          <OriginalScripts text={note} />
        </p>
      ))}
      <p className="word-small-source">{language.notesSource}</p>
      <h3 className="word-subheading">{language.wordsTitle}</h3>
      <RevealList as="ul" className="word-related">
        {language.words.map((word) => (
          <li key={word.id}>
            <span lang="grc" className="word-related-lemma">
              {word.lemma}
              <i data-transliteration="" className="translit-inline">
                {word.transliteration}
              </i>
              <q>{word.gloss}</q>
            </span>
            <span className="text-right text-meta tabular-nums text-ink-3 max-sm:text-left">
              {word.n === 1 ? text.once : text.times.replace("{n}", String(word.n))}
            </span>
            <span className="word-related-places">
              {word.places.map((place, at) => (
                <span key={place.href}>
                  {at > 0 ? ", " : ""}
                  <Link href={place.href} className="link-page whitespace-nowrap">
                    {place.reference}
                  </Link>
                </span>
              ))}
            </span>
          </li>
        ))}
      </RevealList>
      <p className="word-prose">
        <OriginalScripts text={language.closing} />
      </p>
      {language.closingVerse ? <VerseQuote verse={language.closingVerse} /> : null}
      <p className="word-small-source">{language.countsSource}</p>
    </div>
  );
}
