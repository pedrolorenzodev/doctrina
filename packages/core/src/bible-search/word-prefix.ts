import type { VerseIndex } from "@doctrina/core/bible-search/verse-index";

export function wordsStartingWith(index: VerseIndex, prefix: string): number[] {
  let low = 0;
  let high = index.words.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (index.words[middle]! < prefix) low = middle + 1;
    else high = middle;
  }
  const found: number[] = [];
  for (let word = low; index.words[word]?.startsWith(prefix); word++) found.push(word);
  return found;
}
