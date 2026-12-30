import { alignEditions, type VerseGroup, type VerseRow } from "@/content/verse-meaning/align-editions";
import type { EditionVectors } from "@/content/verse-meaning/vector-file";

export type MeaningMatch = { edition: string; book: string; chapter: number; verse: number; score: number };
export type MeaningIndex = { editions: EditionVectors[]; groups: VerseGroup[] };

const scoreFloor = 0.55;
const gibberishSimilarity = 0.5;

type RowScore = (verse: VerseRow) => number;

function editionScores({ values, norms, dimensions }: EditionVectors, query: Float32Array): Float32Array {
  return norms.map((norm, row) => {
    const start = row * dimensions;
    let sum = 0;
    for (let index = 0; index < dimensions; index++) sum += query[index]! * values[start + index]!;
    return sum / norm;
  });
}

function scoreRows(editions: EditionVectors[], query: Float32Array): RowScore {
  const scores = new Map(editions.map((vectors) => [vectors, editionScores(vectors, query)]));
  return ({ vectors, row }) => scores.get(vectors)![row]!;
}

function groupScore(group: VerseGroup, scoreOf: RowScore): number {
  let sum = 0;
  let best = -1;
  for (const verse of group) {
    const score = scoreOf(verse);
    sum += score;
    best = Math.max(best, score);
  }
  return (best + sum / group.length) / 2;
}

export function buildMeaningIndex(editions: EditionVectors[], gibberish: Float32Array[]): MeaningIndex {
  const probes = gibberish.map((vector) => scoreRows(editions, vector));
  const hasMeaning = (group: VerseGroup) => probes.every((scoreOf) => groupScore(group, scoreOf) < gibberishSimilarity);
  return { editions, groups: alignEditions(editions).filter(hasMeaning) };
}

function shownRow(group: VerseGroup, preferred: readonly string[], scoreOf: RowScore): VerseRow {
  const place = ({ vectors }: VerseRow) => preferred.indexOf(vectors.edition);
  return group.toSorted((one, other) => place(one) - place(other) || scoreOf(other) - scoreOf(one))[0]!;
}

export function closestVerses(
  { editions, groups }: MeaningIndex,
  query: Float32Array,
  preferred: readonly string[],
  limit: number,
): MeaningMatch[] {
  const scoreOf = scoreRows(editions, query);
  return groups
    .map((group) => ({ group, score: groupScore(group, scoreOf) }))
    .filter(({ score }) => score >= scoreFloor)
    .sort((one, other) => other.score - one.score)
    .slice(0, limit)
    .map(({ group, score }) => {
      const { vectors, row } = shownRow(group, preferred, scoreOf);
      const [book = "", chapter, verse] = vectors.ids[row]!.split(".");
      return { edition: vectors.edition, book, chapter: Number(chapter), verse: Number(verse), score };
    });
}
