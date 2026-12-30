import { bibleBooks } from "@doctrina/core/bible-books";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";

export type VerseAlignment = {
  placeCount: number;
  placeOf: Int32Array[];
  verseAt: Int32Array[];
};

type Chapters = Map<string, [number, number]>;

const sameVerseLikeness = 0.3;
const distantVerseLikeness = 0.45;
const steadyLikeness = 0.08;
const psalmTitleShare = 0.4;
const expectedAdvantage = 0.08;
const bookOrder = new Map(bibleBooks.map((book) => [book.id, book.ordinal]));

export function bookRank(book: string): number {
  return bookOrder.get(book) ?? bookOrder.size;
}

function chaptersOf(index: VerseIndex): Chapters {
  const chapters: Chapters = new Map();
  index.verses.forEach((verse, at) => {
    const key = `${verse.book}.${verse.chapter}`;
    const range = chapters.get(key);
    if (range) range[1] = at + 1;
    else chapters.set(key, [at, at + 1]);
  });
  return chapters;
}

function placeKeys(index: VerseIndex): Map<string, number> {
  return new Map(index.verses.map((verse, at) => [`${verse.book}.${verse.chapter}.${verse.verse}`, at]));
}

function likenessBetween(index: VerseIndex, other: VerseIndex) {
  const otherStems = new Map<string, number>();
  const stemNumber = (stem: string) => {
    const known = otherStems.get(stem);
    if (known !== undefined) return known;
    otherStems.set(stem, otherStems.size);
    return otherStems.size - 1;
  };
  const stems = Int32Array.from(index.wordStems, stemNumber);
  const stemsOfOther = Int32Array.from(other.wordStems, stemNumber);
  const seenIn = new Int32Array(otherStems.size).fill(-1);
  let prepared = -1;
  return (verse: number, otherVerse: number): number => {
    if (prepared !== verse) {
      for (let at = index.tokenStarts[verse]!; at < index.tokenStarts[verse + 1]!; at++) {
        seenIn[stems[index.tokens[at]!]!] = verse;
      }
      prepared = verse;
    }
    let shared = 0;
    for (let at = other.tokenStarts[otherVerse]!; at < other.tokenStarts[otherVerse + 1]!; at++) {
      const word = other.tokens[at]!;
      if (seenIn[stemsOfOther[word]!] === verse) shared += other.wordWeights[word]!;
    }
    const total = index.verseWeights[verse]! + other.verseWeights[otherVerse]!;
    return total === 0 ? 0 : (2 * shared) / total;
  };
}

function pairByPlace(index: VerseIndex, otherPlaces: Map<string, number>): Int32Array {
  return Int32Array.from(
    index.verses,
    (verse) => otherPlaces.get(`${verse.book}.${verse.chapter}.${verse.verse}`) ?? -1,
  );
}

function pairBetweenNeighbors(pairs: Int32Array, takenBy: Int32Array) {
  let before = -1;
  pairs.forEach((pair, at) => {
    if (pair === -1) return;
    if (before !== -1 && at - before > 1 && pair - pairs[before]! === at - before) {
      for (let step = 1; step < at - before; step++) {
        const between = pairs[before]! + step;
        if (takenBy[between] !== -1) continue;
        pairs[before + step] = between;
        takenBy[between] = before + step;
      }
    }
    before = at;
  });
}

function pairByWords(
  index: VerseIndex,
  other: VerseIndex,
  otherPlaces: Map<string, number>,
  otherChapters: Chapters,
): Int32Array {
  const likeness = likenessBetween(index, other);
  const pairs = new Int32Array(index.verses.length).fill(-1);
  const takenBy = new Int32Array(other.verses.length).fill(-1);
  const strength = new Float32Array(index.verses.length);
  let expected = -1;
  index.verses.forEach((verse, at) => {
    const samePlace = otherPlaces.get(`${verse.book}.${verse.chapter}.${verse.verse}`) ?? -1;
    if (other.verses[expected]?.book !== verse.book) expected = samePlace;
    let best = -1;
    let bestLikeness = 0;
    const consider = (candidate: number) => {
      if (other.verses[candidate]?.book !== verse.book) return;
      const value = likeness(at, candidate) + (candidate === expected ? expectedAdvantage : 0);
      const holder = takenBy[candidate]!;
      if (value > bestLikeness && (holder === -1 || strength[holder]! < value)) {
        best = candidate;
        bestLikeness = value;
      }
    };
    for (let near = expected - 1; near <= expected + 1; near++) consider(near);
    consider(samePlace);
    if (bestLikeness < sameVerseLikeness + expectedAdvantage) {
      for (const chapter of [verse.chapter - 1, verse.chapter, verse.chapter + 1]) {
        const [from, to] = otherChapters.get(`${verse.book}.${chapter}`) ?? [0, 0];
        for (let candidate = from; candidate < to; candidate++) consider(candidate);
      }
    }
    const isNear = best === samePlace || Math.abs(best - expected) <= 1;
    const isSteady = best === expected && best === samePlace;
    const needed = isSteady ? steadyLikeness + expectedAdvantage : isNear ? sameVerseLikeness : distantVerseLikeness;
    if (best === -1 || bestLikeness < needed) {
      if (expected !== -1) expected += 1;
      return;
    }
    const holder = takenBy[best]!;
    if (holder !== -1) pairs[holder] = -1;
    takenBy[best] = at;
    pairs[at] = best;
    const mayBeTitle = verse.book === "Ps" && verse.verse === 1 && best !== samePlace;
    strength[at] = mayBeTitle ? bestLikeness * psalmTitleShare : bestLikeness;
    expected = best + 1;
  });
  pairBetweenNeighbors(pairs, takenBy);
  return pairs;
}

function referenceFirst(a: VerseIndex, b: VerseIndex): number {
  const standard = (index: VerseIndex) => (index.versification.includes("kjv") ? 0 : 1);
  return standard(a) - standard(b) || (a.id < b.id ? -1 : 1);
}

function joinWithinLanguage(indexes: readonly VerseIndex[], groups: Map<VerseIndex, Int32Array>, firstGroup: number) {
  let groupCount = firstGroup;
  const done: { index: VerseIndex; places: Map<string, number>; chapters: Chapters }[] = [];
  for (const index of [...indexes].sort(referenceFirst)) {
    const groupOf = new Int32Array(index.verses.length).fill(-1);
    const taken = new Set<number>();
    for (const earlier of done) {
      const earlierGroups = groups.get(earlier.index)!;
      const pairs =
        earlier.index.versification === index.versification
          ? pairByPlace(index, earlier.places)
          : pairByWords(index, earlier.index, earlier.places, earlier.chapters);
      pairs.forEach((pair, at) => {
        if (pair === -1 || groupOf[at] !== -1 || taken.has(earlierGroups[pair]!)) return;
        groupOf[at] = earlierGroups[pair]!;
        taken.add(groupOf[at]!);
      });
      if (groupOf.every((group) => group !== -1)) break;
    }
    groupOf.forEach((group, at) => {
      if (group === -1) groupOf[at] = groupCount++;
    });
    groups.set(index, groupOf);
    done.push({ index, places: placeKeys(index), chapters: chaptersOf(index) });
  }
  return groupCount;
}

function joinLanguages(indexes: readonly VerseIndex[], groups: Map<VerseIndex, Int32Array>, groupCount: number) {
  const joined = Int32Array.from({ length: groupCount }, (_, group) => group);
  const [first, second] = (["en", "es"] as const).map((language) =>
    indexes
      .filter((index) => index.language === language && index.versification.includes("kjv"))
      .sort(referenceFirst)
      .at(0),
  );
  if (!first || !second) return joined;
  const places = placeKeys(first);
  const firstChapters = chaptersOf(first);
  const secondChapters = chaptersOf(second);
  second.verses.forEach((verse, at) => {
    const chapter = `${verse.book}.${verse.chapter}`;
    const [from, to] = firstChapters.get(chapter) ?? [0, 0];
    const [secondFrom, secondTo] = secondChapters.get(chapter)!;
    const pair = places.get(`${chapter}.${verse.verse}`);
    if (pair === undefined || to - from !== secondTo - secondFrom) return;
    joined[groups.get(second)![at]!] = groups.get(first)![pair]!;
  });
  return joined;
}

export function alignEditions(indexes: readonly VerseIndex[]): VerseAlignment {
  const groups = new Map<VerseIndex, Int32Array>();
  let groupCount = 0;
  for (const language of ["en", "es"] as const) {
    groupCount = joinWithinLanguage(
      indexes.filter((index) => index.language === language),
      groups,
      groupCount,
    );
  }
  const joined = joinLanguages(indexes, groups, groupCount);
  const positions = new Float64Array(groupCount).fill(-1);
  for (const index of [...indexes].sort(referenceFirst)) {
    index.verses.forEach((verse, at) => {
      const group = joined[groups.get(index)![at]!]!;
      if (positions[group] === -1) positions[group] = bookRank(verse.book) * 1e7 + verse.chapter * 1e4 + verse.verse;
    });
  }
  const ordered = [...positions.keys()].filter((group) => positions[group] !== -1);
  ordered.sort((a, b) => positions[a]! - positions[b]! || a - b);
  const placeOfGroup = new Int32Array(groupCount);
  ordered.forEach((group, place) => (placeOfGroup[group] = place));
  const placeOf = indexes.map((index) => groups.get(index)!.map((group) => placeOfGroup[joined[group]!]!));
  const verseAt = placeOf.map((places) => {
    const verses = new Int32Array(ordered.length).fill(-1);
    places.forEach((place, verse) => (verses[place] = verse));
    return verses;
  });
  return { placeCount: ordered.length, placeOf, verseAt };
}

const remembered = new WeakMap<VerseIndex, { indexes: VerseIndex[]; alignment: VerseAlignment }[]>();

export function alignmentOf(indexes: readonly VerseIndex[]): VerseAlignment {
  const [first] = indexes;
  if (!first) return { placeCount: 0, placeOf: [], verseAt: [] };
  const known = remembered.get(first) ?? [];
  const match = known.find(
    (entry) => entry.indexes.length === indexes.length && entry.indexes.every((index, at) => index === indexes[at]),
  );
  if (match) return match.alignment;
  const alignment = alignEditions(indexes);
  remembered.set(first, [...known, { indexes: [...indexes], alignment }]);
  return alignment;
}
