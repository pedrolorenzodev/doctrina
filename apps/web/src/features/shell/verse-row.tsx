import { useSyncExternalStore } from "react";
import type { FoundVerse } from "@doctrina/core/bible-search/response";
import type { Locale } from "@doctrina/core/locale";
import { Line } from "@/features/shell/result-line";
import { verseExcerpt } from "@/features/shell/verse-excerpt";

const wideBox = "(min-width: 40rem)";
const room = { wide: 230, narrow: 130 };

function subscribeWidth(listener: () => void) {
  const media = matchMedia(wideBox);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

const editionLabel = (verse: FoundVerse) => `${verse.editionName} (${verse.abbreviation})`;

type VerseRowProps = {
  id: string;
  dataId: string;
  verse: FoundVerse;
  locale: Locale;
  selected: boolean;
  onPointer: () => void;
  onPick: () => void;
};

export function VerseRow({ id, dataId, verse, locale, selected, onPointer, onPick }: VerseRowProps) {
  const wide = useSyncExternalStore(
    subscribeWidth,
    () => matchMedia(wideBox).matches,
    () => true,
  );
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-id={dataId}
      data-edition={verse.edition}
      data-selected={selected ? "" : undefined}
      onPointerMove={onPointer}
      onClick={onPick}
      className="cursor-pointer rounded-7 px-3 py-2.5 transition-colors duration-120 ease-standard data-selected:bg-hover"
    >
      <span className="block font-head text-search-title text-ink">{verse.reference}</span>
      <span className="mt-0.5 block text-label leading-normal text-ink-3">{editionLabel(verse)}</span>
      <Line
        fragment={verseExcerpt(verse.text, verse.marks, wide ? room.wide : room.narrow)}
        quote
        clamped
        lang={verse.language === locale ? undefined : verse.language}
      />
    </li>
  );
}
