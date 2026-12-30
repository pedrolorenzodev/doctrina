import { useMemo } from "react";
import { lookupQuery, type LookupQuery } from "@doctrina/core/bible-reference/lookup";
import type { NameLanguage } from "@doctrina/core/bible-reference/names";
import type { ChipModel } from "@/features/shell/lookup-chips";
import { chipModels, type LookupText } from "@/features/shell/lookup-text";

type LookupChipsOptions = {
  shown: LookupQuery | null;
  previewed: string | null;
  locale: NameLanguage;
  lookupText: Record<NameLanguage, LookupText>;
};

export function useLookupChips({ shown, previewed, locale, lookupText }: LookupChipsOptions): {
  chips: ChipModel[] | null;
  preview: LookupQuery | null;
} {
  const preview = useMemo(() => (previewed ? lookupQuery(previewed, locale) : null), [previewed, locale]);
  const query = preview ?? shown;
  const chips = useMemo(() => (query ? chipModels(query, lookupText[query.language]) : null), [query, lookupText]);
  return { chips, preview };
}
