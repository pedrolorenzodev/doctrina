import type { EditionVectors } from "@/content/verse-meaning/vector-file";

export type VerseRow = { vectors: EditionVectors; row: number };
export type VerseGroup = VerseRow[];

const reach = 4;
const stepPenalty = 0.08;
const sameVerseSimilarity = 0.5;

function rowSimilarity(one: VerseRow, other: VerseRow): number {
  const { dimensions } = one.vectors;
  const [from, to] = [one.row * dimensions, other.row * dimensions];
  let sum = 0;
  for (let index = 0; index < dimensions; index++) {
    sum += one.vectors.values[from + index]! * other.vectors.values[to + index]!;
  }
  return sum / (one.vectors.norms[one.row]! * other.vectors.norms[other.row]!);
}

function versesByBook(vectors: EditionVectors): Map<string, VerseRow[]> {
  const rows = vectors.ids.map((id, row) => ({ id, verse: { vectors, row } }));
  const books = Map.groupBy(rows, ({ id }) => id.split(".", 1)[0]!);
  return new Map([...books].map(([book, verses]) => [book, verses.map(({ verse }) => verse)]));
}

const idOf = ({ vectors, row }: VerseRow): string => vectors.ids[row]!;

function closestGroup(verse: VerseRow, groups: VerseGroup[], expected: number[]): number | null {
  let best: number | null = null;
  let bestScore = -1;
  for (const center of new Set(expected)) {
    for (let at = Math.max(0, center - reach); at <= Math.min(groups.length - 1, center + reach); at++) {
      const similarity = rowSimilarity(verse, groups[at]![0]!);
      const score = similarity - stepPenalty * Math.abs(at - center);
      if (similarity >= sameVerseSimilarity && score > bestScore) [best, bestScore] = [at, score];
    }
  }
  return best;
}

function joinBook(groups: VerseGroup[], verses: VerseRow[]): VerseGroup[] {
  const byId = new Map(groups.map((group, at) => [idOf(group[0]!), at]));
  const unmatched: VerseGroup[] = [];
  let next = 0;
  for (const verse of verses) {
    const sameId = byId.get(idOf(verse)) ?? next;
    const at = closestGroup(verse, groups, [next, sameId]) ?? (sameId === next ? sameId : null);
    const group = at === null ? undefined : groups[at];
    if (group) group.push(verse);
    else unmatched.push([verse]);
    next = (at ?? next) + 1;
  }
  return unmatched;
}

export function alignEditions(editions: EditionVectors[]): VerseGroup[] {
  const books = new Map<string, VerseGroup[]>();
  const loose: VerseGroup[] = [];
  for (const vectors of editions) {
    for (const [book, verses] of versesByBook(vectors)) {
      const groups = books.get(book);
      if (groups) loose.push(...joinBook(groups, verses));
      else
        books.set(
          book,
          verses.map((verse) => [verse]),
        );
    }
  }
  return [...books.values(), loose].flat();
}
