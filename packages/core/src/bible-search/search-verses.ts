import { alignmentOf } from "@doctrina/core/bible-search/align-editions";
import { markWords } from "@doctrina/core/bible-search/mark-words";
import { isWholeWordThatGrows, matchWords } from "@doctrina/core/bible-search/match-words";
import { type ParsedQuery, parseQuery, type TypedWord } from "@doctrina/core/bible-search/parse-query";
import {
  emptyScores,
  type Floors,
  lenientFloors,
  type Plan,
  scorePlan,
  smallestShareOfBest,
  tiers,
  tooFewVerses,
  usualFloors,
  type VerseScores,
} from "@doctrina/core/bible-search/score-verses";
import type { MatchQuality, VerseHit, VerseSearchOptions, VerseSearchResult } from "@doctrina/core/bible-search/types";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";

type TypedPlan = Plan & { typed: TypedWord[] };

const equalWithin = 0.005;
const vagueShareOfBest = 0.7;
const partialShareOfWhole = 0.72;
const pastedQuoteWords = 7;
const agreementBonus = 0.006;
const orderSteps = 1e5;
const placeSteps = 1e6;
const qualityOfTier: Record<number, MatchQuality> = {
  [tiers.phrase]: "phrase",
  [tiers.all]: "all",
  [tiers.most]: "most",
};

export function prepareVerseSearch(indexes: readonly VerseIndex[]) {
  alignmentOf(indexes);
}

function plansFor(indexes: readonly VerseIndex[], parsed: ParsedQuery, growsWholeWords: boolean): TypedPlan[] {
  const plan = (typed: TypedWord[], book: string | null, chapter: number | null): TypedPlan => ({
    typed,
    words: matchWords(indexes, typed, growsWholeWords),
    phrases: typed.map((word) => word.phrase),
    phraseCount: parsed.phraseCount,
    book,
    chapter,
  });
  const plans = parsed.words.length > 0 ? [plan(parsed.words, null, null)] : [];
  const hint = parsed.bookHint;
  return hint ? [...plans, plan(hint.words, hint.book, hint.chapter)] : plans;
}

function scoreIndexes(indexes: readonly VerseIndex[], plans: Plan[], floors: Floors): VerseScores[] {
  const best = { match: 0 };
  return indexes.map((index, at) => {
    const scores = emptyScores(index);
    for (const plan of plans) scorePlan(index, plan, at, floors, best, scores);
    return scores;
  });
}

type Scored = { plans: TypedPlan[]; scores: VerseScores[]; isVague: boolean };

function hasAnyMatch(plans: TypedPlan[]): boolean {
  return plans.some(({ words }) => words.some((word) => word.some(({ matches }) => matches.length > 0)));
}

function hasTooFew(scores: VerseScores[]): boolean {
  return scores.every(({ match, tier }) => {
    const reached = match.reduce((count, value) => (value > 0 ? count + 1 : count), 0);
    return reached < tooFewVerses && tier.every((value) => value < tiers.all);
  });
}

function hasEnoughWholeWords(scores: VerseScores[], isSingle: boolean): boolean {
  const [tier, enough] = isSingle ? [tiers.all, tooFewVerses] : [tiers.phrase, 1];
  return scores.some((one) => one.tier.reduce((count, reached) => (reached >= tier ? count + 1 : count), 0) >= enough);
}

function scoreParsed(indexes: readonly VerseIndex[], parsed: ParsedQuery): Scored {
  let plans = plansFor(indexes, parsed, false);
  if (!hasAnyMatch(plans)) return { plans, scores: [], isVague: false };
  let scores = scoreIndexes(indexes, plans, usualFloors);
  const last = parsed.words.at(-1)!;
  const canGrow = !last.finished && last.phrase === -1 && isWholeWordThatGrows(indexes, last.text);
  if (canGrow && !hasEnoughWholeWords(scores, parsed.words.length === 1)) {
    plans = plansFor(indexes, parsed, true);
    scores = scoreIndexes(indexes, plans, usualFloors);
  }
  const isVague = hasTooFew(scores);
  return { plans, scores: isVague ? scoreIndexes(indexes, plans, lenientFloors) : scores, isVague };
}

function preferenceOrder(indexes: readonly VerseIndex[], preferred: readonly string[]): number[] {
  const rank = (at: number) => {
    const wanted = preferred.indexOf(indexes[at]!.id);
    return wanted === -1 ? preferred.length : wanted;
  };
  return indexes.map((_, at) => at).sort((a, b) => rank(a) - rank(b) || a - b);
}

function bestEditions(
  indexes: readonly VerseIndex[],
  scores: VerseScores[],
  placeOf: Int32Array[],
  placeCount: number,
  order: number[],
) {
  const edition = new Int16Array(placeCount).fill(-1);
  const match = new Float32Array(placeCount);
  const position = new Float32Array(placeCount);
  const bestTier = new Uint8Array(placeCount);
  const agreeing = new Uint8Array(placeCount);
  for (const at of order) {
    const { match: matches, position: positions, tier } = scores[at]!;
    const places = placeOf[at]!;
    for (let verse = 0; verse < matches.length; verse++) {
      if (matches[verse] === 0) continue;
      const place = places[verse]!;
      const current = edition[place]!;
      agreeing[place]! += 1;
      if (positions[verse]! > position[place]!) position[place] = positions[verse]!;
      if (current !== -1) {
        const isOtherLanguage = indexes[current]!.language !== indexes[at]!.language;
        if (isOtherLanguage && bestTier[place]! >= tiers.all) continue;
        if (matches[verse]! <= match[place]! + equalWithin) continue;
      }
      edition[place] = at;
      match[place] = matches[verse]!;
      bestTier[place] = tier[verse]!;
    }
  }
  return { edition, match, position, agreeing };
}

export function searchVerses(
  indexes: readonly VerseIndex[],
  query: string,
  options: VerseSearchOptions,
): VerseSearchResult {
  const parsed = parseQuery(query);
  const result = searchParsed(indexes, parsed, options);
  const looksPasted = parsed.phraseCount > 0 && parsed.words.length >= pastedQuoteWords;
  return result.total === 0 && looksPasted ? searchParsed(indexes, parseQuery(query, true), options) : result;
}

function searchParsed(
  indexes: readonly VerseIndex[],
  parsed: ParsedQuery,
  options: VerseSearchOptions,
): VerseSearchResult {
  const { plans, scores, isVague } = scoreParsed(indexes, parsed);
  if (scores.length === 0) return { total: 0, hits: [] };
  const { placeCount, placeOf, verseAt } = alignmentOf(indexes);
  const best = bestEditions(indexes, scores, placeOf, placeCount, preferenceOrder(indexes, options.preferred));
  const tierAt = (place: number) => {
    const at = best.edition[place]!;
    return scores[at]!.tier[verseAt[at]![place]!]!;
  };

  let highest = 0;
  let hasWhole = false;
  best.match.forEach((match, place) => {
    if (match === 0) return;
    highest = Math.max(highest, match);
    if (tierAt(place) !== tiers.most) hasWhole = true;
  });
  const cut = highest * (hasWhole ? partialShareOfWhole : isVague ? vagueShareOfBest : smallestShareOfBest);
  const keys: number[] = [];
  best.match.forEach((match, place) => {
    if (match === 0 || match < cut) return;
    const position = best.position[place]! + agreementBonus * best.agreeing[place]!;
    keys.push(Math.round(position * orderSteps) * placeSteps + (placeSteps - 1 - place));
  });
  const ranked = Float64Array.from(keys).sort().reverse();

  const hits = [...ranked.subarray(options.offset, options.offset + options.limit)].map((key): VerseHit => {
    const place = placeSteps - 1 - (key % placeSteps);
    const at = best.edition[place]!;
    const index = indexes[at]!;
    const verse = verseAt[at]![place]!;
    const alsoIn = indexes.flatMap((other, order) => {
      const otherVerse = verseAt[order]![place]!;
      return order !== at && otherVerse !== -1 && scores[order]!.match[otherVerse]! >= cut ? [other.id] : [];
    });
    const plan = plans.at(-1)!.book === index.verses[verse]!.book ? plans.at(-1)! : plans[0]!;
    return {
      ...index.verses[verse]!,
      edition: index.id,
      marks: markWords(index, at, verse, plan, plan.typed),
      quality: qualityOfTier[tierAt(place)]!,
      alsoIn,
    };
  });
  return { total: ranked.length, hits };
}
