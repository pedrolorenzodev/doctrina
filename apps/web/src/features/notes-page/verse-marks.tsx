import type { HighlightColor } from "@doctrina/core/highlights";
import type { ItemUnit } from "@/features/notes-page/page-items";

const fill: Record<HighlightColor, string> = {
  yellow: "bg-hl-yellow",
  green: "bg-hl-green",
  sky: "bg-hl-sky",
  pink: "bg-hl-pink",
  orange: "bg-hl-orange",
};

const halo: Record<HighlightColor, string> = {
  yellow: "ring-2 ring-hl-yellow",
  green: "ring-2 ring-hl-green",
  sky: "ring-2 ring-hl-sky",
  pink: "ring-2 ring-hl-pink",
  orange: "ring-2 ring-hl-orange",
};

export const swatch: Record<HighlightColor, string> = {
  yellow: "bg-hls-yellow",
  green: "bg-hls-green",
  sky: "bg-hls-sky",
  pink: "bg-hls-pink",
  orange: "bg-hls-orange",
};

function UnitText({ unit, chosen }: { unit: ItemUnit; chosen: HighlightColor[] }) {
  const text = unit.text ?? "";
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const highlight of unit.highlights) {
    if (highlight.from < at || highlight.from >= text.length) continue;
    const to = Math.min(highlight.to, text.length);
    parts.push(text.slice(at, highlight.from));
    const state = chosen.length === 0 ? "" : chosen.includes(highlight.color) ? halo[highlight.color] : "opacity-45";
    parts.push(
      <mark
        key={highlight.id}
        data-color={highlight.color}
        className={`rounded-3 px-px text-ink-2 transition duration-200 ease-standard motion-reduce:transition-none ${fill[highlight.color]} ${state}`}
      >
        {text.slice(highlight.from, to)}
      </mark>,
    );
    at = to;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

export function VerseMarks({ units, chosen }: { units: ItemUnit[]; chosen: HighlightColor[] }) {
  if (units.length === 1 && units[0]) return <UnitText unit={units[0]} chosen={chosen} />;
  return units.map((unit, index) => (
    <span key={unit.verse}>
      {index > 0 ? " " : null}
      <span className="mr-0.75 align-super font-ui text-axis text-ink-3">{unit.place}</span>
      <UnitText unit={unit} chosen={chosen} />
    </span>
  ));
}
