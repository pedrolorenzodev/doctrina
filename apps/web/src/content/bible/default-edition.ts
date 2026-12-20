import type { BibleBook } from "@doctrina/core/bible-books";
import { defaultTranslationId } from "@doctrina/core/bible/default-translation";
import type { Locale } from "@doctrina/core/locale";
import { spanishEdition } from "@/lib/spanish-edition";
import type { UiText } from "@/content/ui-text/types";
import { getBibleTranslations } from "@/content/get-bible";

export function defaultEditionId(locale: Locale, book: BibleBook): string {
  if (locale === "es" && spanishEdition) return spanishEdition;
  return defaultTranslationId(locale, book);
}

async function readsDeuterocanonInSpanish(locale: Locale): Promise<boolean> {
  if (locale !== "es" || !spanishEdition) return false;
  const found = (await getBibleTranslations()).find((translation) => translation.id === spanishEdition);
  return (found?.bookCount ?? 0) >= 73;
}

export async function deuterocanonNotice(locale: Locale, reader: UiText["reader"]): Promise<string> {
  if (!reader.deuteroNoticeEnglish || (await readsDeuterocanonInSpanish(locale))) return reader.deuteroNotice;
  return `${reader.deuteroNotice} ${reader.deuteroNoticeEnglish}`;
}
