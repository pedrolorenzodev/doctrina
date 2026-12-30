import { parseArgs } from "node:util";
import { findByMeaning } from "@/content/verse-meaning/find-by-meaning";
import { paraphrases, unrelated } from "./verse-meaning-cases.mjs";

const { values: options } = parseArgs({
  options: {
    editions: { type: "string", default: "rv1909,bsb,web-c" },
    details: { type: "boolean", default: false },
  },
});
const editions = options.editions.split(",");
const limit = 10;
const share = (count, total) => `${Math.round((100 * count) / total)} %`;
const percentile = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))];
const megabytes = () => Math.round(process.memoryUsage().rss / 1e6);

const countsPsalmTitles = new Set(["navarra"]);
const isExpected = (expected, { edition, book, chapter, verse }) =>
  expected.some((id) => {
    const [expectedBook, expectedChapter, expectedVerse] = id.split(".");
    const titleVerses = book === "Ps" && countsPsalmTitles.has(edition) ? 2 : 0;
    const shift = verse - Number(expectedVerse);
    return book === expectedBook && chapter === Number(expectedChapter) && shift >= 0 && shift <= titleVerses;
  });

setInterval(() => {}, 1000);
const memoryBefore = megabytes();
const loadStarted = performance.now();
if ((await findByMeaning("primera consulta", { editions, limit })) === null) {
  throw new Error("No model or no vectors: run data/scripts/verse-vectors.mjs first");
}
const firstLoad = Math.round(performance.now() - loadStarted);

const times = [];
async function timed(query) {
  const started = performance.now();
  const matches = await findByMeaning(query, { editions, limit });
  times.push(performance.now() - started);
  return matches ?? [];
}

const results = [];
for (const { language, query, expected } of paraphrases) {
  const matches = await timed(query);
  results.push({ language, query, matches, rank: matches.findIndex((match) => isExpected(expected, match)) + 1 });
}
const noise = [];
for (const query of unrelated) noise.push({ query, matches: await timed(query) });

for (const language of ["es", "en", "all"]) {
  const group = results.filter((result) => language === "all" || result.language === language);
  const recall = [1, 3, 5, 10].map(
    (top) => `@${top} ${share(group.filter(({ rank }) => rank > 0 && rank <= top).length, group.length)}`,
  );
  const empty = group.filter(({ matches }) => matches.length === 0).length;
  console.log(`${language} (${group.length}): ${recall.join("  ")}  empty ${empty}`);
}
const noisy = noise.filter(({ matches }) => matches.length > 0);
const rows = noise.reduce((sum, { matches }) => sum + matches.length, 0);
console.log(`unrelated (${noise.length}): ${noisy.length} with rows, ${rows} rows in total`);
times.sort((one, other) => one - other);
console.log(`time p50 ${percentile(times, 0.5).toFixed(0)} ms, p95 ${percentile(times, 0.95).toFixed(0)} ms`);
console.log(`first query ${firstLoad} ms, memory ${memoryBefore} MB before and ${megabytes()} MB after`);

if (options.details) {
  const place = ({ edition, book, chapter, verse, score }) =>
    `${book} ${chapter}:${verse} ${edition} ${score.toFixed(3)}`;
  for (const { query, rank, matches } of [...results, ...noise.map((entry) => ({ ...entry, rank: "-" }))]) {
    console.log(`${rank}\t${query}\t${matches.slice(0, 3).map(place).join(" | ")}`);
  }
}
process.exit();
