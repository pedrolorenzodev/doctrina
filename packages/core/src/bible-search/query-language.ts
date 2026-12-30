import { splitWords } from "@doctrina/core/bible-search/split-words";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordStem } from "@doctrina/core/bible-search/word-stem";
import { wordsStartingWith } from "@doctrina/core/bible-search/word-prefix";

type Language = VerseIndex["language"];

const maxCharacters = 400;
const maxWords = 24;
const minimumPrefix = 3;
const rareShare = 1e-4;
const strongestVote = 3;
const clearLead = 1.5;
const onlySpanish = /[ñ¿¡]/i;

function versesWith(index: VerseIndex, words: readonly number[]): number {
  return words.reduce((sum, word) => sum + index.postingStarts[word + 1]! - index.postingStarts[word]!, 0);
}

type ShareByLanguage = Record<Language, number>;

function shares(indexes: readonly VerseIndex[], wordsIn: (index: VerseIndex) => readonly number[]): ShareByLanguage {
  const share = { es: 0, en: 0 };
  for (const index of indexes) {
    share[index.language] = Math.max(share[index.language], versesWith(index, wordsIn(index)) / index.verses.length);
  }
  return share;
}

function sharesOf(indexes: readonly VerseIndex[], word: string, isLast: boolean): ShareByLanguage {
  const whole = shares(indexes, (index) => index.stemWords.get(wordStem(word, index.language)) ?? []);
  if (whole.es + whole.en > 0 || !isLast || word.length < minimumPrefix) return whole;
  return shares(indexes, (index) => wordsStartingWith(index, word));
}

export function queryLanguage(indexes: readonly VerseIndex[], query: string): Language | null {
  const typed = query.slice(0, maxCharacters).normalize("NFC");
  const words = splitWords(typed).slice(0, maxWords);
  let lead = onlySpanish.test(typed) ? strongestVote : 0;
  words.forEach(({ word }, at) => {
    const share = sharesOf(indexes, word, at === words.length - 1);
    const vote = Math.log2((share.es + rareShare) / (share.en + rareShare));
    lead += Math.max(-strongestVote, Math.min(strongestVote, vote));
  });
  if (Math.abs(lead) < clearLead) return null;
  return lead > 0 ? "es" : "en";
}
