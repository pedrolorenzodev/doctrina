import { appendFileSync, existsSync, readFileSync, renameSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { normalizeBibleFile } from "@doctrina/core/bible/normalize-bible";
import { loadEmbedder } from "@/content/verse-meaning/load-embedder";
import { hashEditionSources, quantize, readEditionVectors, vectorPaths } from "@/content/verse-meaning/vector-file";

const dataDir = fileURLToPath(new URL("../", import.meta.url));
const model = JSON.parse(readFileSync(join(dataDir, "sources", "verse-meaning-model.json"), "utf8"));
const modelDir = join(dataDir, "models", model.dir);
const chunkSize = 240;

const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});
const idOf = (row) => `${row.book}.${row.chapter}.${row.verse}`;

function checkModelFiles() {
  for (const { file, sha256 } of model.files) {
    const found = createHash("sha256")
      .update(readFileSync(join(modelDir, file)))
      .digest("hex");
    if (found !== sha256) throw new Error(`${file}: sha256 does not match data/sources/verse-meaning-model.json`);
  }
}

function versesOf(dir, edition) {
  const { rows, errors } = normalizeBibleFile(
    edition,
    readJson(join(dir, `${edition}.json`)),
    readJson(join(dir, `${edition}.display.json`)),
  );
  if (rows.length === 0 || errors.length > 0) throw new Error(`${edition}: missing or unreadable`);
  return rows.map((row) => ({ id: idOf(row), text: row.text.replace(/\s+/g, " ").trim() }));
}

function startEmbedders(count) {
  const workers = Array.from({ length: count }, () => new Worker(new URL(import.meta.url)));
  const embedShare = (worker, texts) =>
    new Promise((resolve, reject) => {
      worker.once("error", reject);
      worker.once("message", (rows) => {
        worker.off("error", reject);
        resolve(rows);
      });
      worker.postMessage(texts);
    });
  return {
    async embed(texts) {
      const share = Math.ceil(texts.length / count);
      const parts = await Promise.all(
        workers.map((worker, index) => embedShare(worker, texts.slice(index * share, (index + 1) * share))),
      );
      return Buffer.concat(parts.flat().map((row) => Buffer.from(row.buffer, row.byteOffset, row.byteLength)));
    },
    stop: () => Promise.all(workers.map((worker) => worker.terminate())),
  };
}

function finishedRows(paths, header) {
  const sameRun = existsSync(paths.header) && readFileSync(paths.header, "utf8") === header;
  if (!sameRun || !existsSync(paths.values)) {
    writeFileSync(paths.header, header);
    writeFileSync(paths.values, "");
    return 0;
  }
  const rows = Math.floor(readFileSync(paths.values).byteLength / model.dimensions);
  truncateSync(paths.values, rows * model.dimensions);
  return rows;
}

async function buildEdition(dir, edition, embedders) {
  const verses = versesOf(dir, edition);
  const header = JSON.stringify({
    edition,
    modelRevision: model.revision,
    dimensions: model.dimensions,
    sources: await hashEditionSources(dir, edition),
    ids: verses.map((verse) => verse.id),
  });
  const partial = { header: join(dir, `${edition}.vectors.part.json`), values: join(dir, `${edition}.vectors.part`) };
  const started = performance.now();
  const first = finishedRows(partial, header);
  for (let from = first; from < verses.length; from += chunkSize) {
    appendFileSync(
      partial.values,
      await embedders.embed(verses.slice(from, from + chunkSize).map((verse) => verse.text)),
    );
    if ((from / chunkSize) % 10 < 1) console.log(`${edition}: ${from} of ${verses.length}`);
  }
  const paths = vectorPaths(dir, edition);
  renameSync(partial.values, paths.values);
  renameSync(partial.header, paths.manifest);
  const seconds = Math.round((performance.now() - started) / 1000);
  console.log(`${edition}: ${verses.length - first} verses in ${seconds} s, ${verses.length} in total`);
}

async function main() {
  const { values: options, positionals: editions } = parseArgs({
    allowPositionals: true,
    options: {
      check: { type: "boolean", default: false },
      force: { type: "boolean", default: false },
      dir: { type: "string", default: join(dataDir, "corpus", "bibles") },
      threads: { type: "string", default: "3" },
    },
  });
  if (editions.length === 0) throw new Error("Usage: verse-vectors.mjs <edition...> [--check]");
  checkModelFiles();
  const pending = [];
  for (const edition of editions) {
    if (options.force) rmSync(vectorPaths(options.dir, edition).manifest, { force: true });
    const current = await readEditionVectors(options.dir, edition, model.revision);
    console.log(`${edition}: ${current ? `${current.ids.length} vectors, current` : "missing or stale"}`);
    if (!current) pending.push(edition);
  }
  if (options.check || pending.length === 0) {
    process.exitCode = pending.length > 0 ? 1 : 0;
    return;
  }
  const embedders = startEmbedders(Number(options.threads));
  for (const edition of pending) await buildEdition(options.dir, edition, embedders);
  await embedders.stop();
}

if (isMainThread) {
  await main();
} else {
  const embedder = loadEmbedder(modelDir);
  parentPort.on("message", async (texts) => {
    const embed = await embedder;
    const rows = [];
    for (const text of texts) rows.push(quantize(await embed(text)));
    parentPort.postMessage(rows);
  });
}
