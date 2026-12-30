export type SearchableVerse = {
  book: string;
  chapter: number;
  verse: number;
  text: string;
  label?: string;
};

export type SearchableEdition = {
  id: string;
  language: "es" | "en";
  versification: string;
  verses: SearchableVerse[];
};

export type MatchQuality = "phrase" | "all" | "most";

export type VerseHit = SearchableVerse & {
  edition: string;
  marks: [number, number][];
  quality: MatchQuality;
  alsoIn: string[];
};

export type VerseSearchOptions = {
  preferred: readonly string[];
  offset: number;
  limit: number;
};

export type VerseSearchResult = { total: number; hits: VerseHit[] };
