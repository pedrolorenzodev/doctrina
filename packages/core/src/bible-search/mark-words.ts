import type { Plan } from "@doctrina/core/bible-search/score-verses";
import { splitWords } from "@doctrina/core/bible-search/split-words";
import type { TypedWord } from "@doctrina/core/bible-search/parse-query";
import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";
import { wordSlots } from "@doctrina/core/bible-search/word-slots";
import { wordStem } from "@doctrina/core/bible-search/word-stem";

const tellingWeight = 1.6;

type Marked = { from: number; to: number; at: number; inRow: boolean };

function markEnd(index: VerseIndex, typed: TypedWord, span: { word: string; from: number; to: number }): number {
  const isUnfinished =
    !typed.finished &&
    span.word.startsWith(typed.text) &&
    wordStem(span.word, index.language) !== wordStem(typed.text, index.language);
  return isUnfinished && span.to - span.from === span.word.length ? span.from + typed.text.length : span.to;
}

export function markWords(
  index: VerseIndex,
  indexAt: number,
  verse: number,
  plan: Plan,
  typed: readonly TypedWord[],
): [number, number][] {
  const { weights, slotOf, slotStarts, typedAt } = wordSlots(
    index,
    plan.words.map((perIndex) => perIndex[indexAt]!),
  );
  const spans = splitWords(index.verses[verse]!.text);
  const choices = spans.map(({ word }) => {
    const slot = slotOf[index.wordIds.get(word) ?? -1] ?? -1;
    return slot === -1 ? [] : [...typedAt.subarray(slotStarts[slot], slotStarts[slot + 1])];
  });
  const runs = choices.map(() => new Map<number, number>());
  choices.forEach((choice, token) => {
    for (const at of choice) runs[token]!.set(at, (runs[token - 1]?.get(at - 1) ?? 0) + 1);
  });
  for (let token = choices.length - 2; token >= 0; token--) {
    for (const [at, length] of runs[token]!) {
      const next = runs[token + 1]!.get(at + 1);
      if (next !== undefined) runs[token]!.set(at, Math.max(length, next));
    }
  }

  const heaviest = Math.max(0, ...weights);
  const needed = Math.min(tellingWeight, heaviest);
  const marked = spans.flatMap((span, token): Marked[] => {
    let best = -1;
    for (const [at, length] of runs[token]!) if (best === -1 || length > runs[token]!.get(best)!) best = at;
    if (best === -1) return [];
    const inRow = runs[token]!.get(best)! > 1;
    const phrase = plan.phrases[best]!;
    const loneInPhrase = phrase !== -1 && !inRow && plan.phrases.filter((other) => other === phrase).length > 1;
    if (loneInPhrase || (!inRow && weights[best]! < needed)) return [];
    return [{ from: span.from, to: markEnd(index, typed[best]!, span), at: best, inRow }];
  });
  const telling = marked.filter(({ at, inRow }, order) => {
    if (!inRow) return true;
    let from = order;
    let to = order;
    while (from > 0 && marked[from - 1]!.at === marked[from]!.at - 1) from -= 1;
    while (to < marked.length - 1 && marked[to + 1]!.at === marked[to]!.at + 1) to += 1;
    return (
      to - from >= 2 || weights[at]! >= needed || marked.slice(from, to + 1).some((one) => weights[one.at]! >= needed)
    );
  });
  const merged: (Marked & { last: number })[] = [];
  for (const one of telling) {
    const previous = merged.at(-1);
    const between = previous ? index.verses[verse]!.text.slice(previous.to, one.from) : "";
    if (previous && previous.last === one.at - 1 && splitWords(between).length === 0 && between !== "") {
      previous.to = one.to;
      previous.last = one.at;
    } else merged.push({ ...one, last: one.at });
  }
  return merged.map(({ from, to }) => [from, to]);
}
