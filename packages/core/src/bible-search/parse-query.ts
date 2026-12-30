import { lookupBookName, nameKey, ordinalsToDigits } from "@doctrina/core/bible-reference/names";
import { splitWords } from "@doctrina/core/bible-search/split-words";

export type TypedWord = { text: string; finished: boolean; phrase: number };

export type BookHint = { book: string; chapter: number | null; words: TypedWord[] };

export type ParsedQuery = { words: TypedWord[]; phraseCount: number; bookHint: BookHint | null };

type Piece = { text: string; quoted: boolean; open: boolean };

const maxCharacters = 4000;
const maxWords = 120;
const maxPhrases = 3;
const maxWordsWithPhrase = 14;
const maxBookNameWords = 4;
const quoteMarks = /["“”„«»]/;
const onlyDigits = /^\d+$/;
const chatShortcuts: Record<string, string> = { q: "que", xq: "porque", pq: "porque", u: "you", ur: "your" };
const hyphenatedLineBreak = /(\p{L})[-\u00ad]\s*\n\s*(?=\p{Ll})/gu;

function piecesOf(query: string): Piece[] {
  const parts = query.split(quoteMarks);
  return parts
    .map((text, at) => ({ text, quoted: at % 2 === 1, open: at === parts.length - 1 }))
    .filter((piece) => splitWords(piece.text).length > 0);
}

function wordsOf(text: string, open: boolean, phrase: number): TypedWord[] {
  const spans = splitWords(text);
  return spans.map(({ word, to }, at) => ({
    text: phrase === -1 ? (chatShortcuts[word] ?? word) : word,
    finished: !(open && at === spans.length - 1 && to === text.length),
    phrase,
  }));
}

function wholeBookName(words: TypedWord[]): string | null {
  const key = nameKey(ordinalsToDigits(words.map((word) => word.text).join(" ")));
  const entry = lookupBookName(key);
  if (!entry) return null;
  const abbreviation = key.length < 4 && key !== "job" && !/^\d[a-z]{2}/.test(key);
  return abbreviation ? null : entry.id;
}

function findBookHint(words: TypedWord[]): BookHint | null {
  if (words.length > maxWordsWithPhrase || words.some((word) => word.phrase !== -1 && words.length < 2)) return null;
  let end = words.length;
  while (end > 0 && onlyDigits.test(words[end - 1]!.text)) end -= 1;
  for (let size = Math.min(maxBookNameWords, words.length); size > 0; size--) {
    for (const from of [0, end - size]) {
      if (from < 0 || from + size > end) continue;
      const named = words.slice(from, from + size);
      const book = named.every((word) => word.phrase === -1) ? wholeBookName(named) : null;
      if (book === null) continue;
      const after = words[from + size];
      const chapter = after && onlyDigits.test(after.text) ? Number(after.text) : null;
      const rest = [...words.slice(0, from), ...words.slice(from + size)].filter((word) => !onlyDigits.test(word.text));
      if (rest.length > 0) return { book, chapter, words: rest };
    }
  }
  return null;
}

function typedWords(query: string, ignoreQuotes: boolean): { words: TypedWord[]; phraseCount: number } {
  const pieces = ignoreQuotes ? [] : piecesOf(query);
  const quoted = pieces.filter((piece) => piece.quoted).length;
  if (quoted > 0 && quoted <= maxPhrases) {
    let phrase = 0;
    const words = pieces.flatMap((piece) => wordsOf(piece.text, piece.open, piece.quoted ? phrase++ : -1));
    if (words.length <= maxWordsWithPhrase) return { words, phraseCount: quoted };
  }
  return { words: wordsOf(query, true, -1), phraseCount: 0 };
}

export function parseQuery(query: string, ignoreQuotes = false): ParsedQuery {
  const clean = query.slice(0, maxCharacters).normalize("NFC").replace(hyphenatedLineBreak, "$1").trimStart();
  const typed = typedWords(clean, ignoreQuotes);
  const words = typed.words.filter((word) => word.phrase !== -1 || !onlyDigits.test(word.text)).slice(0, maxWords);
  return { words, phraseCount: typed.phraseCount, bookHint: findBookHint(typed.words) };
}
