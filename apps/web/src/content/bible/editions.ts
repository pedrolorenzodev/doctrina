import { translationMeta, translationOrder } from "@doctrina/core/bible/translation-meta";
import { getBibleTranslations } from "@/content/get-bible";
import type { Locale } from "@doctrina/core/locale";

export type Edition = { id: string; abbreviation: string; displayName: string; language: Locale };

export async function getEditions(): Promise<Edition[]> {
  const available = await getBibleTranslations();
  const extra = available.flatMap((translation): Edition[] =>
    !translationMeta[translation.id] && translation.abbreviation && translation.displayName
      ? [
          {
            id: translation.id,
            abbreviation: translation.abbreviation,
            displayName: translation.displayName,
            language: translation.language,
          },
        ]
      : [],
  );
  const own = translationOrder.flatMap((id): Edition[] => {
    const found = available.find((translation) => translation.id === id);
    const meta = translationMeta[id];
    return found && meta
      ? [{ id, abbreviation: meta.abbreviation, displayName: meta.displayName, language: found.language }]
      : [];
  });
  return [...extra, ...own];
}
