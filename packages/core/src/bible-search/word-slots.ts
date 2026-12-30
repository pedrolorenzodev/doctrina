import type { MatchedWord } from "@doctrina/core/bible-search/match-words";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";

export type WordSlots = {
  weights: Float32Array;
  slotOf: Int32Array;
  slotStarts: Int32Array;
  typedAt: Int32Array;
  quality: Float32Array;
};

export function wordSlots(index: VerseIndex, words: readonly MatchedWord[]): WordSlots {
  const slotOf = new Int32Array(index.words.length).fill(-1);
  const slots: { at: number; quality: number }[][] = [];
  words.forEach(({ matches }, at) => {
    for (const { word, quality } of matches) {
      if (slotOf[word] === -1) {
        slotOf[word] = slots.length;
        slots.push([]);
      }
      slots[slotOf[word]!]!.unshift({ at, quality });
    }
  });
  const slotStarts = new Int32Array(slots.length + 1);
  slots.forEach((slot, order) => (slotStarts[order + 1] = slotStarts[order]! + slot.length));
  const uses = slots.flat();
  return {
    weights: Float32Array.from(words, ({ weight }) => weight),
    slotOf,
    slotStarts,
    typedAt: Int32Array.from(uses, ({ at }) => at),
    quality: Float32Array.from(uses, ({ quality }) => quality),
  };
}
