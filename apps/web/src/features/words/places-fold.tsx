import Link from "next/link";
import type { VersePlace } from "@/content/get-word-study";

const plus = "+";

type PlacesFoldProps = { label: string; places: VersePlace[]; more: string | null };

export function PlacesFold({ label, places, more }: PlacesFoldProps) {
  return (
    <details className="group/more mt-3 text-btn text-ink-3">
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-4 py-1.25 font-medium text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="inline-block w-3 text-center text-ink-3 transition-transform duration-200 ease-standard group-open/more:rotate-45"
        >
          {plus}
        </span>
        {label}
      </summary>
      <p className="m-0 mt-1 text-ui-sm leading-loose text-ink-2">
        {places.map((place, at) => (
          <span key={place.href + at}>
            {at > 0 ? ", " : ""}
            <Link href={place.href} className="link-page whitespace-nowrap">
              {place.reference}
            </Link>
          </span>
        ))}
        {more ? <span>{more}</span> : null}
      </p>
    </details>
  );
}
