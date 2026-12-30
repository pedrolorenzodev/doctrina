import { bookFamiliarity } from "@doctrina/core/bible-search/book-familiarity";
import type { MatchedWord } from "@doctrina/core/bible-search/match-words";
import { verseReader } from "@doctrina/core/bible-search/read-verse";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordSlots } from "@doctrina/core/bible-search/word-slots";

export type Plan = {
  words: MatchedWord[][];
  phrases: number[];
  phraseCount: number;
  book: string | null;
  chapter: number | null;
};

export type VerseScores = { match: Float32Array; position: Float32Array; tier: Uint8Array };

export type Floors = { coverage: number; longQuery: number };

export type Best = { match: number };

export const usualFloors: Floors = { coverage: 0.45, longQuery: 0.6 };
export const lenientFloors: Floors = { coverage: 0.28, longQuery: 0.36 };

export const tiers = { most: 1, all: 2, phrase: 3 } as const;
export const tooFewVerses = 5;
export const smallestShareOfBest = 0.62;

const longQueryWords = 10;
const verseSmoothing = 2;
const repeatedWordShare = 0.8;
const coverageShare = 0.67;
const orderShare = 0.13;
const phraseShare = 0.2;
const mostRepeatGain = 1.5;
const bookBonus = 0.12;
const chapterBonus = 0.05;
const fitBonus = 0.04;
const familiarBonus = 0.03;
const openingBonus = 0.02;
const openingReach = 12;
const mostVersesReadForOneWord = 4000;
const tellingWeight = 1.6;
const guessesThatAgree = 2;

function timesTypedSoFar(words: readonly MatchedWord[]): number[] {
  const times = new Map<number, number>();
  return words.map(({ matches }, at) => {
    const word = matches[0]?.word ?? -1 - at;
    times.set(word, (times.get(word) ?? 0) + 1);
    return times.get(word)!;
  });
}

function coverageOf(index: VerseIndex, words: readonly MatchedWord[], uses: number[]) {
  const covered = new Float32Array(index.verses.length);
  const found = new Uint8Array(index.verses.length);
  const countedFor = new Int16Array(index.verses.length).fill(-1);
  for (const at of uses) {
    const { weight, matches } = words[at]!;
    for (const { word, quality } of matches) {
      const points = weight * quality;
      const end = index.postingStarts[word + 1]!;
      for (let post = index.postingStarts[word]!; post < end; post++) {
        const verse = index.postings[post]!;
        if (countedFor[verse] === at) continue;
        countedFor[verse] = at;
        covered[verse]! += points;
        found[verse]! += 1;
      }
    }
  }
  return { covered, found };
}

function guessworkIn(index: VerseIndex, words: readonly MatchedWord[], uses: number[]) {
  const guesses = coverageOf(
    index,
    words,
    uses.filter((at) => words[at]!.guessed),
  ).found;
  const known = coverageOf(
    index,
    words,
    uses.filter((at) => !words[at]!.guessed && words[at]!.weight >= tellingWeight),
  ).found;
  return { guesses, known };
}

export function emptyScores(index: VerseIndex): VerseScores {
  const size = index.verses.length;
  return { match: new Float32Array(size), position: new Float32Array(size), tier: new Uint8Array(size) };
}

export function scorePlan(
  index: VerseIndex,
  plan: Plan,
  indexAt: number,
  floors: Floors,
  best: Best,
  scores: VerseScores,
) {
  const words = plan.words.map((perIndex) => perIndex[indexAt]!);
  const timesTyped = timesTypedSoFar(words);
  const uses = timesTyped.flatMap((times, at) => (times === 1 ? [at] : []));
  const { covered, found } = coverageOf(index, words, uses);
  const wanted = uses.reduce((sum, at) => sum + words[at]!.weight, 0);
  if (wanted === 0) return;
  const wantedAgain = words.reduce((sum, { weight }, at) => (timesTyped[at]! > 1 ? sum + weight : sum), 0);
  const isLong = words.length >= longQueryWords;
  const isSingle = words.length === 1;
  const isQuoted = plan.phraseCount > 0;
  const quotedUses = uses.filter((at) => plan.phrases[at] !== -1).length;
  const hasUnknownWord = plan.words.some((perIndex) => perIndex.every(({ matches }) => matches.length === 0));
  const guesswork = words.some(({ guessed }) => guessed) ? guessworkIn(index, words, uses) : null;
  const candidates = covered.reduce((count, points) => (points > 0 ? count + 1 : count), 0);
  const readsVerses = !isSingle || isQuoted || candidates < mostVersesReadForOneWord;
  const read = verseReader(index, wordSlots(index, words), plan.phrases, timesTyped);

  for (let verse = 0; verse < covered.length; verse++) {
    const points = covered[verse]!;
    if (points === 0 || found[verse]! < quotedUses) continue;
    if (guesswork && guesswork.known[verse] === 0 && guesswork.guesses[verse]! > 0 && found[verse]! < uses.length) {
      if (hasUnknownWord || guesswork.guesses[verse]! < guessesThatAgree) continue;
    }
    const verseWeight = index.verseWeights[verse]!;
    const coverage = points / wanted;
    const reachable = isLong ? points / Math.min(wanted, repeatedWordShare * verseWeight) : coverage;
    if (!isQuoted && reachable < floors.coverage) continue;
    if (!isLong && coverage * mostRepeatGain + phraseShare + bookBonus < best.match * smallestShareOfBest) continue;
    const place = index.verses[verse]!;
    if (plan.book !== null && place.book !== plan.book) continue;

    let match = coverage;
    let tier: number = found[verse] === uses.length ? tiers.all : tiers.most;
    let opening = 0;
    if (readsVerses) {
      const reading = read(verse);
      if (reading.phrasesFound < plan.phraseCount) continue;
      const covering = (points + reading.repeated) / (wanted + wantedAgain);
      if (!isSingle) match = covering * (coverageShare + orderShare * reading.order) + phraseShare * reading.run;
      if (reading.inRow && (!isSingle || isQuoted)) tier = tiers.phrase;
      if (isLong) {
        const containment = reading.contained / (verseWeight + verseSmoothing);
        if (Math.max(coverage, containment) < floors.longQuery) continue;
        match = Math.max(match, containment);
      }
      opening = Math.max(0, 1 - reading.firstAt / openingReach);
    }
    if (plan.book !== null) match += bookBonus + (plan.chapter === place.chapter ? chapterBonus : 0);
    if (match <= scores.match[verse]!) continue;
    if (match > best.match) best.match = match;
    scores.match[verse] = match;
    scores.tier[verse] = tier;
    scores.position[verse] =
      match +
      fitBonus * Math.min(1, points / verseWeight) +
      familiarBonus * bookFamiliarity(place.book) +
      openingBonus * opening;
  }
}
