export const spanishEdition = process.env.NEXT_PUBLIC_SPANISH_EDITION || null;

export const spanishEditionName = process.env.NEXT_PUBLIC_SPANISH_EDITION_NAME || null;

export function editionForLanguage(translation: string, language: string): string {
  return language === "es" && spanishEdition ? spanishEdition : translation;
}

export const spanishEditionAbbreviation = process.env.NEXT_PUBLIC_SPANISH_EDITION_ABBREVIATION || null;
