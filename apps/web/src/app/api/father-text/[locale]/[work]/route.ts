import { englishEditionAbbreviation } from "@/content/father-work-links";
import { hasItemName, itemShortName } from "@/content/item-names";
import { getFatherWork } from "@/content/get-father-works";
import { getSpanishFatherWork } from "@/content/get-father-works-es";
import { fatherWorkHref } from "@/content/routes";
import { getUiText } from "@/content/ui-text/get-ui-text";
import { markerLabel } from "@/features/reader/father-marker";
import { locales } from "@doctrina/core/locale";
import type { FatherNoteWork } from "@/features/notes-page/father-note-work";

const maxOrdinals = 400;

export async function GET(request: Request, { params }: RouteContext<"/api/father-text/[locale]/[work]">) {
  const { locale, work: id } = await params;
  const known = locales.find((candidate) => candidate === locale);
  const work = known ? await getFatherWork(id) : null;
  if (!known || !work) return new Response(null, { status: 404 });
  const wanted = new Set(
    (new URL(request.url).searchParams.get("o") ?? "")
      .split(",")
      .map(Number)
      .filter((ordinal) => Number.isInteger(ordinal))
      .slice(0, maxOrdinals),
  );
  const labels = getUiText(known).reader.fatherWork;
  const spanish = await getSpanishFatherWork(id);
  const pick = (divisions: typeof work.divisions) =>
    divisions
      .filter((division) => wanted.has(division.ordinal))
      .map((division) => ({
        ordinal: division.ordinal,
        place: markerLabel(division.locator, labels.markers),
        locator: division.locator,
        text: division.text,
      }));
  const body: FatherNoteWork = {
    id: work.id,
    name: hasItemName(work.id) ? itemShortName(work.id, known) : work.title,
    href: fatherWorkHref(known, work.id),
    editions: [
      ...(spanish
        ? [
            {
              key: spanish.edition.id,
              view: "es",
              abbreviation: labels.aiAbbreviation.replace("{year}", String(spanish.edition.year)),
              divisions: pick(spanish.divisions),
            },
          ]
        : []),
      {
        key: work.id,
        view: "en",
        abbreviation: englishEditionAbbreviation(work.edition),
        divisions: pick(work.divisions),
      },
    ],
  };
  return Response.json(body);
}
