import { getBibleBook } from "@doctrina/core/bible-books";
import type { BookId, NameLanguage } from "@doctrina/core/bible-reference/names";
import type { ParsedPart } from "@doctrina/core/bible-reference/parse";
import type { VersesPerChapter } from "@doctrina/core/bible-reference/resolve";
import { versification } from "@doctrina/core/bible-reference/versification";
import { translationDefaults } from "@doctrina/core/bible/translation-defaults";

export function detectQueryLanguage(parts: ParsedPart[], fallback?: NameLanguage): NameLanguage | "unknown" {
  let es = 0;
  let en = 0;
  for (const part of parts) {
    if ("error" in part || part.passage.inherited !== "none") continue;
    if (part.passage.language === "es") es += 1;
    if (part.passage.language === "en") en += 1;
  }
  if (es > en) return "es";
  if (en > es) return "en";
  return fallback ?? "unknown";
}

const lookupTranslations = { es: "rv1909", en: "web-c" } as const satisfies Record<NameLanguage, string>;

export function translationForLanguage(language: NameLanguage): string {
  return lookupTranslations[language];
}

export function lookupTranslation(language: NameLanguage, book: BookId): string {
  const translation = lookupTranslations[language];
  if (versification[translation]?.books[book]) return translation;
  return getBibleBook(book)?.section === "deuterocanon" ? translationDefaults.deuterocanon : translation;
}

export function lookupStructure(language: NameLanguage): VersesPerChapter {
  const own = versification[lookupTranslations[language]]?.books ?? {};
  const fallback = versification[translationDefaults.deuterocanon]?.books ?? {};
  const merged: VersesPerChapter = { ...own };
  for (const [book, counts] of Object.entries(fallback)) {
    if (!merged[book] && getBibleBook(book)?.section === "deuterocanon") merged[book] = counts;
  }
  return merged;
}
