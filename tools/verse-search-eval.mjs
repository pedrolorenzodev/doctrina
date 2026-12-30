import { existsSync, readFileSync } from "node:fs";
import "./register-alias.mjs";

const { bibleVersification, normalizeBibleFile } = await import("@doctrina/core/bible/normalize-bible");
const { alignmentOf } = await import("@doctrina/core/bible-search/align-editions");
const { searchVerses } = await import("@doctrina/core/bible-search/search-verses");
const { buildVerseIndex } = await import("@doctrina/core/bible-search/verse-index");

const wantsHeldOut = process.argv.includes("--held-out");
const wantsDetails = process.argv.includes("--details");
const corpus = new URL("../data/corpus/bibles/", import.meta.url);
const targetUses = new Set(["U1", "U4", "U5", "U6", "U7", "U8", "U11"]);
const publicIds = ["rv1909", "bsb", "kjv", "web-c", "dra"];
const pageSize = 5;
const rounds = 3;

const readJson = (url, fallback) => (existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : fallback);

function loadEdition(id) {
  const raw = readJson(new URL(`${id}.json`, corpus), null);
  if (raw === null) return [];
  const display = readJson(new URL(`${id}.display.json`, corpus), {});
  const verses = normalizeBibleFile(id, raw, display).rows.map(({ book, chapter, verse, text, label }) => ({
    book,
    chapter,
    verse,
    text,
    ...(label === undefined ? {} : { label }),
  }));
  const language = id === "rv1909" || id === "navarra" ? "es" : "en";
  return [{ id, language, versification: bibleVersification[id] ?? id, verses }];
}

const placeName = ({ book, chapter, verse }) => `${book}.${chapter}.${verse}`;
const percent = (part, whole) => (whole === 0 ? "-" : `${((100 * part) / whole).toFixed(1)} %`);
const percentile = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))].time;

function rankOf(entry, indexes, alignment, placesById, hits) {
  const accepted = new Set(
    entry.accepted.flatMap((reference) => {
      const at = indexes.findIndex((index) => index.id === "kjv");
      const verse = placesById[at].get(reference);
      if (verse === undefined) throw new Error(`unknown reference ${reference}`);
      return [alignment.placeOf[at][verse]];
    }),
  );
  const acceptedNames = new Set(entry.accepted);
  return hits.findIndex((hit) => {
    const at = indexes.findIndex((index) => index.id === hit.edition);
    const own = alignment.placeOf[at][placesById[at].get(placeName(hit))];
    return accepted.has(own) || (hit.book !== "Ps" && acceptedNames.has(placeName(hit)));
  });
}

function report(name, ids, entries) {
  const buildStart = performance.now();
  const indexes = ids.flatMap(loadEdition).map(buildVerseIndex);
  const buildTime = performance.now() - buildStart;
  if (!indexes.some((index) => index.id === "kjv")) {
    console.log(`${name}: no corpus, skipped`);
    return;
  }
  const alignment = alignmentOf(indexes);
  const placesById = indexes.map((index) => new Map(index.verses.map((verse, at) => [placeName(verse), at])));
  const times = [];
  const results = entries.map((entry) => {
    const options = { preferred: [entry.language === "es" ? "rv1909" : "bsb"], offset: 0, limit: pageSize };
    let result;
    const own = [];
    for (let round = 0; round < rounds; round++) {
      const start = performance.now();
      result = searchVerses(indexes, entry.query, options);
      own.push(performance.now() - start);
    }
    times.push({ query: entry.query, time: own.sort((a, b) => a - b)[Math.floor(rounds / 2)] });
    return { entry, result, rank: rankOf(entry, indexes, alignment, placesById, result.hits) };
  });

  const summary = (label, chosen) => {
    const top = (size) => chosen.filter(({ rank }) => rank !== -1 && rank < size).length;
    console.log(
      `  ${label}: ${chosen.length} queries, top-1 ${percent(top(1), chosen.length)}, top-3 ${percent(top(3), chosen.length)}`,
    );
  };
  const answered = unrelated.map(({ query, language }) => {
    const preferred = [language === "es" ? "rv1909" : "bsb"];
    return { query, total: searchVerses(indexes, query, { preferred, offset: 0, limit: pageSize }).total };
  });
  const withRows = answered.filter(({ total }) => total > 0);
  times.sort((a, b) => a.time - b.time);
  console.log(`${name} (${indexes.length} editions, ready in ${buildTime.toFixed(0)} ms with reading)`);
  const plural = results.filter(({ entry }) => entry.set === "plural");
  summary("Latin American plurals", plural);
  const target = results.filter(({ entry }) => targetUses.has(entry.use) && entry.set === undefined);
  summary("U1, U4-U8, U11", target);
  summary(
    "  Spanish",
    target.filter(({ entry }) => entry.language === "es"),
  );
  summary(
    "  English",
    target.filter(({ entry }) => entry.language === "en"),
  );
  summary(
    "U2, U3, U9, U10",
    results.filter(({ entry }) => !targetUses.has(entry.use)),
  );
  console.log(
    `  time p50 ${percentile(times, 0.5).toFixed(1)} ms, p95 ${percentile(times, 0.95).toFixed(1)} ms, worst ${times.at(-1).time.toFixed(1)} ms (${times.at(-1).query.slice(0, 40)})`,
  );
  console.log(
    `  unrelated: ${withRows.length} of ${answered.length} return rows: ${withRows.map(({ query, total }) => `${query} ${total}`).join(", ")}`,
  );
  for (const { entry, result, rank } of results) {
    if (rank === 0 && !wantsDetails) continue;
    const first = result.hits.slice(0, 3).map((hit) => `${placeName(hit)} ${hit.edition}`);
    console.log(
      `  ${rank === -1 ? "miss" : `#${rank + 1}  `} ${entry.use} ${entry.query.slice(0, 70)} | total ${result.total} | ${first.join(", ")}`,
    );
  }
}

const all = JSON.parse(readFileSync(new URL("./verse-search-eval.json", import.meta.url), "utf8"));
const unrelated = all.filter((entry) => entry.use === "none");
const remembered = all.filter((entry) => entry.use !== "none");
const chosen = remembered.filter((entry) => entry.heldOut === wantsHeldOut);
console.log(`${wantsHeldOut ? "Held-out" : "Tuned"} set: ${chosen.length} of ${remembered.length}`);
report("Public editions", publicIds, chosen);
if (existsSync(new URL("navarra.json", corpus))) report("With the private edition", [...publicIds, "navarra"], chosen);
