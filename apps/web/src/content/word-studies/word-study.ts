import type { GlossaryTradition } from "@/content/get-glossary";

export type EditionText = string | Partial<Record<"navarra" | "rv1909" | "bsb", string>>;

export type StudySense = {
  n: string;
  title: string;
  summary: string;
  example?: string;
  places?: string[];
  morePlaces?: boolean;
  exampleChosen?: boolean;
  debate?: boolean;
};

export type StudyAbbreviation = { term: string; text: string; note?: string };

export type StudyQuote = { text: string; source: string; aiTranslated: boolean };

export type StudyTradition = {
  tradition: GlossaryTradition;
  quote: StudyQuote;
  link?: { href: string; label: string };
  note?: string;
  more?: StudyQuote;
};

export type EarlyWriter = {
  who: string;
  work: string;
  date?: string;
  dateNote?: string;
  quotes: { text: string; locator?: string }[];
  edition: string;
};

export type WordDebate = {
  verses: string[];
  inSense: { title: string; text: string; placesLabel: string; go: string };
  arrival: { before: string; link: string };
  readings: {
    title: string;
    subtitle: string;
    rows: { name: string; label: string }[];
    rowsSource: string;
    traditions: StudyTradition[];
    silent: string;
    author: { label: string; quote: StudyQuote };
    lexicon: { label: string; text: string };
  };
  language: {
    title: string;
    subtitle: string;
    lead: string;
    bars: { id: string; label: string }[];
    keyBar: string;
    barsSource: string;
    examplesTitle: string;
    examples: { ref: string; note: EditionText }[];
    notes: EditionText[];
    notesSource: EditionText;
    wordsTitle: string;
    words: { id: string; gloss: string }[];
    closing: string;
    closingVerse: string;
    countsSource: string;
  };
  early: { title: string; subtitle: string; note: string; writers: EarlyWriter[] };
};

export type WordStudyText = {
  status: "draft";
  subtitle: string;
  note: string;
  senses: StudySense[];
  abbreviations: StudyAbbreviation[];
  abbreviationsTitle: string;
  abbreviationsSource: string;
  chosenExample: string;
  debate?: WordDebate;
};

export type WordStudy = { es: WordStudyText; en: WordStudyText };
