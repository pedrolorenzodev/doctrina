import type { TypedWord } from "@doctrina/core/bible-search/parse-query";
import {
  bitCount,
  letterMask,
  startsAlike,
  typoAllowance,
  typoDistance,
} from "@doctrina/core/bible-search/typo-distance";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordsStartingWith } from "@doctrina/core/bible-search/word-prefix";
import { equivalentStemsOf } from "@doctrina/core/bible-search/typed-equivalents";
import { rarity } from "@doctrina/core/bible-search/word-rarity";
import { wordStem } from "@doctrina/core/bible-search/word-stem";

export type WordMatch = { word: number; quality: number };

export type MatchedWord = { weight: number; guessed: boolean; matches: WordMatch[] };

export const formQuality = 0.9;
const equivalentQuality = 0.8;
const unfinishedQuality = 0.85;
const unfinishedBesideWholeWordQuality = 0.55;
const partialQuality = 0.5;
const typoQuality = 0.8;
const typoStep = 0.12;
const typoSpread = 0.5;
const maxTypoLookups = 12;
const maxRecentTypos = 200;
const minimumPartialLength = 4;
const unknownWeight = 3;
const heaviestWeight = 5.5;

type Language = VerseIndex["language"];

function wholeWordMatches(index: VerseIndex, typed: TypedWord, isAlone: boolean): WordMatch[] {
  const exact = index.wordIds.get(typed.text);
  const matches: WordMatch[] = exact === undefined ? [] : [{ word: exact, quality: 1 }];
  if (typed.phrase !== -1) return matches;
  for (const word of index.stemWords.get(wordStem(typed.text, index.language)) ?? []) {
    if (word !== exact) matches.push({ word, quality: formQuality });
  }
  if (isAlone) return matches;
  const known = new Set(matches.map(({ word }) => word));
  for (const equivalent of equivalentStemsOf(typed.text, index.language)) {
    for (const word of index.stemWords.get(equivalent) ?? []) {
      if (!known.has(word)) matches.push({ word, quality: equivalentQuality });
      known.add(word);
    }
  }
  return matches;
}

function prefixMatches(index: VerseIndex, prefix: string, quality: number): WordMatch[] {
  return wordsStartingWith(index, prefix)
    .filter((word) => index.words[word] !== prefix)
    .map((word) => ({ word, quality }));
}

function typoMatches(index: VerseIndex, typed: string): WordMatch[] {
  const allowance = typoAllowance(typed.length);
  if (allowance === 0) return [];
  const mask = letterMask(typed);
  const mostEdits = allowance + 1;
  const found: { word: number; cost: number }[] = [];
  for (let word = 0; word < index.words.length; word++) {
    if (bitCount(mask ^ index.letterMasks[word]!) > mostEdits * 2) continue;
    const candidate = index.words[word]!;
    if (candidate.length < 3 || Math.abs(candidate.length - typed.length) > mostEdits) continue;
    if (!startsAlike(typed, candidate)) continue;
    const cost = typoDistance(typed, candidate, allowance);
    if (cost <= allowance) found.push({ word, cost });
  }
  const nearest = Math.min(...found.map(({ cost }) => cost));
  return found
    .filter(({ cost }) => cost <= nearest + typoSpread)
    .map(({ word, cost }) => ({ word, quality: typoQuality - typoStep * cost }));
}

const recentTypos = new WeakMap<VerseIndex, Map<string, WordMatch[]>>();

function rememberedTypoMatches(index: VerseIndex, typed: string): WordMatch[] {
  const recent = recentTypos.get(index) ?? new Map<string, WordMatch[]>();
  const known = recent.get(typed);
  if (known) return known;
  if (recent.size >= maxRecentTypos) recent.clear();
  const matches = typoMatches(index, typed);
  recent.set(typed, matches);
  recentTypos.set(index, recent);
  return matches;
}

function shareOfVerses(index: VerseIndex, matches: WordMatch[]): number {
  let count = 0;
  for (const { word } of matches) count += index.postingStarts[word + 1]! - index.postingStarts[word]!;
  return Math.min(1, count / index.verses.length);
}

function knownLanguage(indexes: readonly VerseIndex[], found: WordMatch[][][]): Language | null {
  const known = { es: 0, en: 0 };
  indexes.forEach((index, at) => {
    const hits = found.filter((perIndex) => perIndex[at]!.length > 0).length;
    known[index.language] = Math.max(known[index.language], hits);
  });
  if (known.es === known.en) return null;
  return known.es > known.en ? "es" : "en";
}

function matchesWhere(
  indexes: readonly VerseIndex[],
  languages: Set<Language>,
  find: (index: VerseIndex) => WordMatch[],
) {
  return indexes.map((index) => (languages.has(index.language) ? find(index) : []));
}

function add(into: WordMatch[][], extra: WordMatch[][]) {
  extra.forEach((matches, at) => into[at]!.push(...matches));
}

export function isWholeWordThatGrows(indexes: readonly VerseIndex[], word: string): boolean {
  const isWhole = indexes.some((index) => index.stemWords.has(wordStem(word, index.language)));
  if (!isWhole) return false;
  return indexes.some((index) => {
    const stem = wordStem(word, index.language);
    return wordsStartingWith(index, word).some((longer) => index.wordStems[longer] !== stem);
  });
}

export function matchWords(
  indexes: readonly VerseIndex[],
  words: TypedWord[],
  growsWholeWords: boolean,
): MatchedWord[][] {
  const languages = new Set(indexes.map((index) => index.language));
  const found = words.map((typed) => indexes.map((index) => wholeWordMatches(index, typed, words.length === 1)));
  const spoken = knownLanguage(indexes, found);
  const guessedIn = words.map(() => new Set<Language>());
  let typoLookups = 0;

  words.forEach((typed, at) => {
    const perIndex = found[at]!;
    const knownIn = (language: Language) =>
      indexes.some((index, order) => index.language === language && perIndex[order]!.length > 0);
    const missing = new Set([...languages].filter((language) => !knownIn(language)));
    const isWhole = missing.size < languages.size;
    if (!typed.finished && (growsWholeWords || !isWhole || typed.phrase !== -1)) {
      const qualityIn = (language: Language) => {
        if (typed.phrase !== -1) return 1;
        return missing.has(language) ? unfinishedQuality : unfinishedBesideWholeWordQuality;
      };
      const extra = indexes.map((index, order) => {
        if (typed.text.length === 1 && !missing.has(index.language)) return [];
        const whole = new Set(perIndex[order]!.map(({ word }) => word));
        return prefixMatches(index, typed.text, qualityIn(index.language)).filter(({ word }) => !whole.has(word));
      });
      add(perIndex, extra);
    }
    if (typed.phrase !== -1) return;
    const stillMissing = new Set([...missing].filter((language) => !knownIn(language)));
    const unknown = stillMissing.size === languages.size;
    const languagesToGuess = unknown ? stillMissing : new Set([...stillMissing].filter((one) => one === spoken));
    if (languagesToGuess.size === 0 || typoLookups >= maxTypoLookups) return;
    typoLookups += 1;
    guessedIn[at] = languagesToGuess;
    add(
      perIndex,
      matchesWhere(indexes, languagesToGuess, (index) => rememberedTypoMatches(index, typed.text)),
    );
    if (typed.text.length >= minimumPartialLength && perIndex.every((matches) => matches.length === 0)) {
      add(
        perIndex,
        matchesWhere(indexes, languagesToGuess, (index) => prefixMatches(index, typed.text, partialQuality)),
      );
    }
  });

  return found.map((perIndex, order) => {
    const shareIn = { es: 0, en: 0 };
    const exactShareIn = { es: 0, en: 0 };
    indexes.forEach((index, at) => {
      const exact = perIndex[at]!.filter(({ quality }) => quality === 1);
      exactShareIn[index.language] = Math.max(exactShareIn[index.language], shareOfVerses(index, exact));
      shareIn[index.language] = Math.max(shareIn[index.language], shareOfVerses(index, perIndex[at]!));
    });
    const largestShare = Math.max(shareIn.es, shareIn.en);
    return indexes.map((index, at) => {
      const share = shareIn[index.language];
      const anyForm = rarity(share || largestShare);
      const asTyped = rarity(exactShareIn[index.language] || share || largestShare);
      const weight = largestShare === 0 ? unknownWeight : Math.min(heaviestWeight, (anyForm + asTyped) / 2);
      const guessed = guessedIn[order]!.has(index.language);
      return { weight, guessed, matches: perIndex[at]!.sort((a, b) => b.quality - a.quality) };
    });
  });
}
