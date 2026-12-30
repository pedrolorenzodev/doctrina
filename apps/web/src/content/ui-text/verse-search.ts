import type { Locale } from "@doctrina/core/locale";

export type VerseSearchText = {
  verses: string;
  total: string;
  meaning: string;
  emptyHint: string;
  prologue: string;
  searching: string;
  failed: string;
};

export const verseSearchText: Record<Locale, VerseSearchText> = {
  es: {
    verses: "Versículos",
    total: "{n} en total",
    meaning: "Parecidos por significado",
    emptyHint: "También sirven las palabras que recuerdes de un versículo.",
    prologue: "prólogo",
    searching: "Buscando…",
    failed: "No se pudo buscar en la Biblia. Se reintenta al escribir.",
  },
  en: {
    verses: "Verses",
    total: "{n} in total",
    meaning: "Similar in meaning",
    emptyHint: "Any words you remember from a verse work too.",
    prologue: "prologue",
    searching: "Searching…",
    failed: "The Bible could not be searched. It tries again as you type.",
  },
};
