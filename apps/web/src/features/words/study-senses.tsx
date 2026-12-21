import { OriginalScripts } from "@/components/original-scripts";
import { RevealList } from "@/components/reveal-list";
import type { StudySenseView } from "@/content/get-word-study";
import { PlacesFold } from "@/features/words/places-fold";
import { SectionJumpLink } from "@/features/words/section-jump-link";
import { VerseQuote } from "@/features/words/verse-quote";

type StudySensesProps = {
  senses: StudySenseView[];
  tag: string;
  chosenExample: string;
  text: { places: string; placesOne: string; placesMore: string };
  debateTarget: string;
};

export function StudySenses({ senses, tag, chosenExample, text, debateTarget }: StudySensesProps) {
  const label = (count: number) => (count === 1 ? text.placesOne : text.places.replace("{n}", String(count)));
  return (
    <RevealList as="ol" className="m-0 mt-6.5 max-w-190 list-none p-0">
      {senses.map((sense) => (
        <li key={sense.n} className="border-t border-rule pt-5 pb-4.5 last:border-b last:border-rule">
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h3 className="m-0 font-head text-section-heading font-normal text-ink opsz-24">
              <span className="word-sense-number">{sense.n}</span>
              {sense.title}
            </h3>
            <span className="word-sense-tag">{tag}</span>
          </div>
          <p className="m-0 mt-2.5 max-w-160 font-body text-definition font-light text-ink-2">
            <OriginalScripts text={sense.summary} />
          </p>
          {sense.example ? (
            <VerseQuote verse={sense.example}>
              {sense.exampleChosen ? (
                <p className="m-0 mt-1 text-ui-xs leading-normal text-ink-3">{chosenExample}</p>
              ) : null}
            </VerseQuote>
          ) : null}
          {sense.places.length > 0 ? (
            <PlacesFold
              label={label(sense.places.length)}
              places={sense.places}
              more={sense.morePlaces ? text.placesMore : null}
            />
          ) : null}
          {sense.debate ? (
            <div className="word-debate-in-sense">
              <h4>{sense.debate.title}</h4>
              <p>{sense.debate.text}</p>
              <PlacesFold
                label={sense.debate.placesLabel.replace("{n}", String(sense.debate.places.length))}
                places={sense.debate.places}
                more={null}
              />
              <SectionJumpLink target={debateTarget} className="word-go">
                {sense.debate.go}
              </SectionJumpLink>
            </div>
          ) : null}
        </li>
      ))}
    </RevealList>
  );
}
