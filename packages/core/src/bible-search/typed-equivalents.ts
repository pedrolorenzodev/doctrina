import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordStem } from "@doctrina/core/bible-search/word-stem";

const spanishEquivalents = [
  "se os",
  "les os",
  "los os",
  "su vuestro tu",
  "sus vuestro tus",
  "amen amar",
  "esposo marido",
  "esposa mujer",
  "papa padre",
  "mama madre",
  "encontrar hallar",
  "amor caridad",
];

const equivalentStems = new Map(
  spanishEquivalents.map((line) => {
    const [typed = "", ...others] = line.split(" ").map((word) => wordStem(word, "es"));
    return [typed, others];
  }),
);

export function equivalentStemsOf(word: string, language: VerseIndex["language"]): string[] {
  return language === "es" ? (equivalentStems.get(wordStem(word, language)) ?? []) : [];
}
