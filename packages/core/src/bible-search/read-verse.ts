import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import type { WordSlots } from "@doctrina/core/bible-search/word-slots";

export type Reading = {
  order: number;
  run: number;
  inRow: boolean;
  contained: number;
  firstAt: number;
  phrasesFound: number;
  repeated: number;
};

const loneWordShare = 0.35;
const gapPenalty = 0.3;
const runLengthShare = 0.75;

export function verseReader(
  index: VerseIndex,
  slots: WordSlots,
  phrases: readonly number[],
  timesTyped: readonly number[],
) {
  const { weights, slotOf, slotStarts, typedAt, quality } = slots;
  const size = weights.length;
  const lastSeen = new Int32Array(size);
  const runWeight = new Float32Array(size);
  const runLength = new Int32Array(size);
  const closeness = new Float32Array(size);
  const phraseLength = Int32Array.from(phrases, (phrase) => phrases.filter((other) => other === phrase).length);
  const endsPhrase = Uint8Array.from(phrases, (phrase, at) => (phrase !== -1 && phrases[at + 1] !== phrase ? 1 : 0));
  const phraseMet = new Uint8Array(size);
  const timesSeen = new Uint16Array(size);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const linkWeight = totalWeight - (weights[0] ?? 0);
  const reading: Reading = { order: 0, run: 0, inRow: false, contained: 0, firstAt: 0, phrasesFound: 0, repeated: 0 };

  return (verse: number): Reading => {
    for (let at = 0; at < size; at++) {
      lastSeen[at] = -1;
      closeness[at] = 0;
      phraseMet[at] = 0;
      timesSeen[at] = 0;
    }
    let longestRun = 0;
    let heaviestRun = 0;
    let contained = 0;
    let creditedTo = -1;
    let firstAt = -1;
    const from = index.tokenStarts[verse]!;
    const to = index.tokenStarts[verse + 1]!;
    for (let token = from; token < to; token++) {
      const word = index.tokens[token]!;
      const slot = slotOf[word]!;
      if (slot === -1) continue;
      if (firstAt === -1) firstAt = token - from;
      let runHere = 0;
      for (let use = slotStarts[slot]!; use < slotStarts[slot + 1]!; use++) {
        const at = typedAt[use]!;
        const follows = at > 0 && lastSeen[at - 1] === token - 1;
        const length = follows ? runLength[at - 1]! + 1 : 1;
        const weight = (follows ? runWeight[at - 1]! : 0) + weights[at]! * quality[use]!;
        runLength[at] = length;
        runWeight[at] = weight;
        if (length > runHere) runHere = length;
        if (weight > heaviestRun) heaviestRun = weight;
        for (let back = 1; back <= 2 && back <= at; back++) {
          const before = lastSeen[at - back]!;
          if (before === -1 || before === token) continue;
          const near = 1 / (1 + gapPenalty * Math.abs(token - before - back)) / back;
          if (near > closeness[at]!) closeness[at] = near;
          break;
        }
        lastSeen[at] = token;
        timesSeen[at]! += 1;
        if (endsPhrase[at] === 1 && length >= phraseLength[at]!) phraseMet[at] = 1;
      }
      if (runHere > longestRun) longestRun = runHere;
      if (runHere < 2) {
        contained += index.wordWeights[word]! * loneWordShare;
        continue;
      }
      for (let back = Math.max(creditedTo + 1, token - runHere + 1); back <= token; back++) {
        contained += index.wordWeights[index.tokens[back]!]!;
      }
      creditedTo = token;
    }
    let linked = 0;
    let phrasesFound = 0;
    let repeated = 0;
    for (let at = 0; at < size; at++) {
      linked += closeness[at]! * weights[at]!;
      phrasesFound += phraseMet[at]!;
      if (timesTyped[at]! > 1 && timesSeen[at]! >= timesTyped[at]!) repeated += weights[at]!;
    }
    reading.order = linkWeight === 0 ? 1 : linked / linkWeight;
    const weightInRow = totalWeight === 0 ? 0 : heaviestRun / totalWeight;
    const wordsInRow = longestRun > 1 ? longestRun / size : 0;
    reading.run = (1 - runLengthShare) * weightInRow + runLengthShare * wordsInRow;
    reading.inRow = longestRun === size;
    reading.contained = contained;
    reading.firstAt = firstAt;
    reading.phrasesFound = phrasesFound;
    reading.repeated = repeated;
    return reading;
  };
}
