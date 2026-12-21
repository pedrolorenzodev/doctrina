import { getBibleBook } from "@doctrina/core/bible-books";
import { bibleChapterHref } from "@doctrina/core/bible-routes";
import type { LexiconSense } from "@doctrina/core/model/words";
import type { Locale } from "@doctrina/core/locale";
import { defaultEditionId } from "@/content/bible/default-edition";
import { formatVerseRef } from "@/content/format-verse";
import { getBibleVerse } from "@/content/get-bible";
import { getLexiconEntry, getWordOccurrence } from "@/content/get-words";
import { wordHref } from "@/content/routes";
import { wordStudies } from "@/content/word-studies";
import type {
  EarlyWriter,
  EditionText,
  StudyQuote,
  StudyTradition,
  WordDebate,
} from "@/content/word-studies/word-study";

export type VersePlace = { reference: string; href: string };

export type VerseQuote = VersePlace & { text: string };

export type StudySenseView = {
  n: string;
  title: string;
  summary: string;
  example: VerseQuote | null;
  exampleChosen: boolean;
  places: VersePlace[];
  morePlaces: boolean;
  debate: (WordDebate["inSense"] & { places: VersePlace[] }) | null;
};

export type EntryPart = { text: string; abbreviation: number | null };

export type StudyAbbreviationView = { key: number; term: string; text: string; note: string | null };

export type DebateView = {
  readings: Omit<WordDebate["readings"], "traditions"> & { traditions: StudyTradition[] };
  language: {
    title: string;
    subtitle: string;
    lead: string;
    bars: { id: string; label: string; n: number; verses: number; share: number; key: boolean; href: string }[];
    barsSource: string;
    examplesTitle: string;
    examples: (VerseQuote & { note: string })[];
    notes: string[];
    notesSource: string;
    wordsTitle: string;
    words: { id: string; lemma: string; transliteration: string; gloss: string; n: number; places: VersePlace[] }[];
    closing: string;
    closingVerse: VerseQuote | null;
    countsSource: string;
  };
  early: { title: string; subtitle: string; note: string; writers: EarlyWriter[] };
};

export type WordStudyView = {
  subtitle: string;
  note: string;
  chosenExample: string;
  senses: StudySenseView[];
  entry: EntryPart[];
  abbreviations: StudyAbbreviationView[];
  abbreviationsTitle: string;
  abbreviationsSource: string;
  debate: DebateView | null;
  arrival: WordDebate["arrival"] | null;
};

export type { StudyQuote };

const editionKey = (edition: string) =>
  edition === "navarra" || edition === "rv1909" || edition === "bsb" ? edition : null;

function editionText(text: EditionText, edition: string): string | null {
  if (typeof text === "string") return text;
  const key = editionKey(edition);
  return key ? (text[key] ?? null) : null;
}

function placeOf(osis: string, locale: Locale): VersePlace | null {
  const [first = ""] = osis.split("-");
  const [bookId = "", chapter = "0", verse = "0"] = first.split(".");
  const book = getBibleBook(bookId);
  if (!book) return null;
  return {
    reference: formatVerseRef([osis], locale),
    href: `${bibleChapterHref(locale, book, Number(chapter))}#v-${Number(verse)}`,
  };
}

async function quoteOf(osis: string, locale: Locale): Promise<VerseQuote | null> {
  const [first = ""] = osis.split("-");
  const [bookId = "", chapter = "0", verse = "0"] = first.split(".");
  const book = getBibleBook(bookId);
  const place = placeOf(osis, locale);
  if (!book || !place) return null;
  const found = await getBibleVerse(defaultEditionId(locale, book), bookId, Number(chapter), Number(verse));
  if (!found) return null;
  return {
    ...place,
    text: found.text
      .replace(/\s+/g, " ")
      .replace(/^[»\s]+/, "")
      .trim(),
  };
}

function versesOfRef(osis: string): string[] {
  const [from = "", to] = osis.split("-");
  const [book = "", chapter = "0", verse = "0"] = from.split(".");
  if (!to) return [from];
  const last = Number(to.split(".")[2] ?? verse);
  const out: string[] = [];
  for (let at = Number(verse); at <= last; at += 1) out.push(`${book}.${chapter}.${at}`);
  return out;
}

const boundary = /[\p{L}\p{N}]/u;

function splitEntry(entry: string, terms: string[]): { parts: EntryPart[]; order: number[] } {
  const byLength = terms.map((term, index) => ({ term, index })).sort((a, b) => b.term.length - a.term.length);
  const parts: EntryPart[] = [];
  const order: number[] = [];
  let plain = "";
  let at = 0;
  while (at < entry.length) {
    const before = entry[at - 1] ?? " ";
    const hit = boundary.test(before)
      ? undefined
      : byLength.find(({ term }) => {
          if (!entry.startsWith(term, at)) return false;
          const after = entry[at + term.length] ?? " ";
          return !boundary.test(after) || (term.endsWith(".") && !/\p{N}/u.test(after));
        });
    if (!hit) {
      plain += entry[at];
      at += 1;
      continue;
    }
    if (plain) parts.push({ text: plain, abbreviation: null });
    plain = "";
    parts.push({ text: hit.term, abbreviation: hit.index });
    if (!order.includes(hit.index)) order.push(hit.index);
    at += hit.term.length;
  }
  if (plain) parts.push({ text: plain, abbreviation: null });
  return { parts, order };
}

async function languageView(language: WordDebate["language"], locale: Locale, edition: string) {
  const occurrences = await Promise.all(language.bars.map((bar) => getWordOccurrence(bar.id)));
  const largest = Math.max(...occurrences.map((found) => found?.n ?? 0), 1);
  const total = occurrences.reduce((sum, found) => sum + (found?.n ?? 0), 0);
  const keyVerses = occurrences[language.bars.findIndex((bar) => bar.id === language.keyBar)]?.v ?? 0;
  const examples = await Promise.all(
    language.examples.map(async (example) => {
      const quote = await quoteOf(example.ref, locale);
      const note = editionText(example.note, edition);
      return quote && note !== null ? { ...quote, note } : null;
    }),
  );
  const words = await Promise.all(
    language.words.map(async (word) => {
      const [entry, occurrence] = await Promise.all([getLexiconEntry(word.id), getWordOccurrence(word.id)]);
      if (!entry || !occurrence) return null;
      const places = Object.entries(occurrence.b).flatMap(([book, refs]) =>
        refs.flatMap((ref) => placeOf(`${book}.${ref}`, locale) ?? []),
      );
      return {
        id: word.id,
        lemma: entry.lemma.normalize("NFC"),
        transliteration: entry.tr,
        gloss: word.gloss,
        n: occurrence.n,
        places,
      };
    }),
  );
  return {
    title: language.title,
    subtitle: language.subtitle,
    lead: language.lead.replace("{n}", String(total)),
    bars: language.bars.map((bar, index) => ({
      id: bar.id,
      label: bar.label,
      n: occurrences[index]?.n ?? 0,
      verses: occurrences[index]?.v ?? 0,
      share: ((occurrences[index]?.n ?? 0) / largest) * 100,
      key: bar.id === language.keyBar,
      href: wordHref(locale, bar.id),
    })),
    barsSource: language.barsSource,
    examplesTitle: language.examplesTitle.replace("{n}", String(keyVerses)),
    examples: examples.flatMap((example) => (example ? [example] : [])),
    notes: language.notes.flatMap((note) => editionText(note, edition) ?? []),
    notesSource: editionText(language.notesSource, edition) ?? "",
    wordsTitle: language.wordsTitle,
    words: words.flatMap((word) => (word ? [word] : [])),
    closing: language.closing,
    closingVerse: await quoteOf(language.closingVerse, locale),
    countsSource: language.countsSource,
  };
}

export async function getWordStudy(
  id: string,
  locale: Locale,
  lexiconSenses: LexiconSense[],
  entry: string | null,
  edition: string,
  from: string | null,
): Promise<WordStudyView | null> {
  const study = wordStudies[id]?.[locale];
  if (!study) return null;
  const debate = study.debate ?? null;
  const debateVerses = new Set(debate?.verses ?? []);
  const senses = await Promise.all(
    study.senses.map(async (sense) => {
      const lexicon = lexiconSenses.find((candidate) => candidate.n === sense.n);
      const refs = sense.places ?? lexicon?.refs ?? [];
      const own = sense.debate
        ? refs.filter((ref) => !versesOfRef(ref).some((verse) => debateVerses.has(verse)))
        : refs;
      const exampleRef = sense.example ?? own[0];
      return {
        n: sense.n,
        title: sense.title,
        summary: sense.summary,
        example: exampleRef ? await quoteOf(exampleRef, locale) : null,
        exampleChosen: sense.exampleChosen ?? false,
        places: own.flatMap((ref) => placeOf(ref, locale) ?? []),
        morePlaces: sense.morePlaces ?? false,
        debate:
          sense.debate && debate
            ? { ...debate.inSense, places: debate.verses.flatMap((ref) => placeOf(ref, locale) ?? []) }
            : null,
      } satisfies StudySenseView;
    }),
  );
  const split = entry
    ? splitEntry(
        entry,
        study.abbreviations.map((abbreviation) => abbreviation.term),
      )
    : null;
  const abbreviations = (split?.order ?? []).flatMap((index) => {
    const found = study.abbreviations[index];
    return found ? [{ key: index, term: found.term, text: found.text, note: found.note ?? null }] : [];
  });
  return {
    subtitle: study.subtitle,
    note: study.note,
    chosenExample: study.chosenExample,
    senses,
    entry: split?.parts ?? [],
    abbreviations,
    abbreviationsTitle: study.abbreviationsTitle,
    abbreviationsSource: study.abbreviationsSource,
    debate: debate
      ? {
          readings: debate.readings,
          language: await languageView(debate.language, locale, edition),
          early: debate.early,
        }
      : null,
    arrival: debate && from && debateVerses.has(from) ? debate.arrival : null,
  };
}
