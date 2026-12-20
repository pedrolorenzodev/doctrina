import type { HighlightColor } from "@doctrina/core/highlights";
import { hitClassName, leadClassName, lineClassName, rowClassName } from "@/features/notes-page/note-item";
import type { HighlightEntry } from "@/features/notes-page/page-items";
import { swatch, VerseMarks } from "@/features/notes-page/verse-marks";

type HighlightItemProps = {
  entry: HighlightEntry;
  chosen: HighlightColor[];
  openLabel: string;
  colorsLabel: string;
  date: string;
  onOpen: () => void;
};

export function HighlightItem({ entry, chosen, openLabel, colorsLabel, date, onOpen }: HighlightItemProps) {
  return (
    <div data-highlight-item={entry.id} className={`${rowClassName} pb-3.5`}>
      <button type="button" data-hit="" onClick={onOpen} aria-label={openLabel} className={hitClassName} />
      <span className={lineClassName}>
        <span className={leadClassName}>
          <span role="img" aria-label={colorsLabel} className="inline-flex gap-0.75 self-center">
            {entry.colors.map((color) => (
              <i key={color} className={`block size-2.5 rounded-full shadow-swatch ${swatch[color]}`} />
            ))}
          </span>
          <span className="text-cite">{entry.place}</span>
          <span className="text-ui-2xs text-ink-3 tabular-nums">{entry.translation}</span>
        </span>
        <span className="date-mark flex-none tabular-nums">{date}</span>
      </span>
      <p className="m-0 font-body text-item-highlight font-light text-ink-2">
        <VerseMarks units={entry.units} chosen={chosen} />
      </p>
    </div>
  );
}
