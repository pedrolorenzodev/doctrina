import type { MatchQuality } from "@doctrina/core/bible-search/types";

export type FoundVerse = {
  id: string;
  edition: string;
  abbreviation: string;
  editionName: string;
  language: "es" | "en";
  reference: string;
  href: string;
  text: string;
  marks: [number, number][];
  quality: MatchQuality | "meaning";
};

export type VerseSearchResponse = {
  query: string;
  total: number;
  verses: FoundVerse[];
};
