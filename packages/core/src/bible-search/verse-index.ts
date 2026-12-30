import { eachWord } from "@doctrina/core/bible-search/split-words";
import type { SearchableEdition, SearchableVerse } from "@doctrina/core/bible-search/types";
import { letterMask } from "@doctrina/core/bible-search/typo-distance";
import { rarity } from "@doctrina/core/bible-search/word-rarity";
import { wordStem } from "@doctrina/core/bible-search/word-stem";

type CompactArray = Uint16Array | Uint32Array;

export type VerseIndex = {
  id: string;
  language: SearchableEdition["language"];
  versification: string;
  verses: readonly SearchableVerse[];
  words: string[];
  wordIds: Map<string, number>;
  wordStems: string[];
  stemWords: Map<string, number[]>;
  letterMasks: Int32Array;
  wordWeights: Float32Array;
  verseWeights: Float32Array;
  tokens: CompactArray;
  tokenStarts: Uint32Array;
  postings: CompactArray;
  postingStarts: Uint32Array;
};

function compactArray(length: number, highest: number): CompactArray {
  return highest < 0x10000 ? new Uint16Array(length) : new Uint32Array(length);
}

function readTokens(verses: readonly SearchableVerse[]) {
  const firstSeen = new Map<string, number>();
  const tokens: number[] = [];
  const tokenStarts = new Uint32Array(verses.length + 1);
  verses.forEach((verse, at) => {
    tokenStarts[at] = tokens.length;
    eachWord(verse.text, (word) => {
      let id = firstSeen.get(word);
      if (id === undefined) {
        id = firstSeen.size;
        firstSeen.set(word, id);
      }
      tokens.push(id);
    });
  });
  tokenStarts[verses.length] = tokens.length;
  return { firstSeen, tokens, tokenStarts };
}

function buildPostings(tokens: CompactArray, tokenStarts: Uint32Array, wordCount: number) {
  const verseCount = tokenStarts.length - 1;
  const lastVerse = new Int32Array(wordCount).fill(-1);
  const postingStarts = new Uint32Array(wordCount + 1);
  for (let verse = 0; verse < verseCount; verse++) {
    for (let at = tokenStarts[verse]!; at < tokenStarts[verse + 1]!; at++) {
      const word = tokens[at]!;
      if (lastVerse[word] === verse) continue;
      lastVerse[word] = verse;
      postingStarts[word + 1]! += 1;
    }
  }
  for (let word = 0; word < wordCount; word++) postingStarts[word + 1]! += postingStarts[word]!;
  const next = postingStarts.slice(0, wordCount);
  const postings = compactArray(postingStarts[wordCount]!, verseCount);
  lastVerse.fill(-1);
  for (let verse = 0; verse < verseCount; verse++) {
    for (let at = tokenStarts[verse]!; at < tokenStarts[verse + 1]!; at++) {
      const word = tokens[at]!;
      if (lastVerse[word] === verse) continue;
      lastVerse[word] = verse;
      postings[next[word]!] = verse;
      next[word]! += 1;
    }
  }
  return { postings, postingStarts };
}

export function buildVerseIndex(edition: SearchableEdition): VerseIndex {
  const { verses, language } = edition;
  const read = readTokens(verses);
  const words = [...read.firstSeen.keys()].sort((a, b) => (a < b ? -1 : 1));
  const wordIds = new Map(words.map((word, id) => [word, id]));
  const sortedId = compactArray(words.length, words.length);
  for (const [word, id] of read.firstSeen) sortedId[id] = wordIds.get(word)!;
  const tokens = compactArray(read.tokens.length, words.length);
  read.tokens.forEach((id, at) => (tokens[at] = sortedId[id]!));
  const { postings, postingStarts } = buildPostings(tokens, read.tokenStarts, words.length);

  const wordStems = words.map((word) => wordStem(word, language));
  const stemWords = new Map<string, number[]>();
  wordStems.forEach((stem, id) => {
    const members = stemWords.get(stem);
    if (members) members.push(id);
    else stemWords.set(stem, [id]);
  });
  const wordWeights = new Float32Array(words.length);
  for (const family of stemWords.values()) {
    const uses = family.reduce((sum, id) => sum + postingStarts[id + 1]! - postingStarts[id]!, 0);
    for (const id of family) wordWeights[id] = rarity(Math.min(1, uses / verses.length));
  }
  const verseWeights = new Float32Array(verses.length);
  for (let verse = 0; verse < verses.length; verse++) {
    for (let at = read.tokenStarts[verse]!; at < read.tokenStarts[verse + 1]!; at++) {
      verseWeights[verse]! += wordWeights[tokens[at]!]!;
    }
  }
  return {
    id: edition.id,
    language,
    versification: edition.versification,
    verses,
    words,
    wordIds,
    wordStems,
    stemWords,
    letterMasks: Int32Array.from(words, letterMask),
    wordWeights,
    verseWeights,
    tokens,
    tokenStarts: read.tokenStarts,
    postings,
    postingStarts,
  };
}
