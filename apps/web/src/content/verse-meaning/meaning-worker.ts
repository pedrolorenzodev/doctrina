import { parentPort, workerData } from "node:worker_threads";
import { loadEmbedder, type Embedder } from "@/content/verse-meaning/load-embedder";
import type {
  EditionLocation,
  MeaningReply,
  MeaningRequest,
  MeaningWorkerData,
} from "@/content/verse-meaning/meaning-messages";
import { readEditionVectors } from "@/content/verse-meaning/vector-file";
import { buildMeaningIndex, closestVerses, type MeaningIndex } from "@/content/verse-meaning/verse-index";

type LoadedMeaning = { index: MeaningIndex; embed: Embedder };

const gibberish = ["bcdfg", "qwrtp hjkl", "Abcd Xyzw", "kkkkk", "dfg jkl"];
const { modelDir, modelRevision } = workerData as MeaningWorkerData;
const loaded = new Map<string, Promise<LoadedMeaning | null>>();
let embedder: Promise<Embedder> | null = null;

async function loadMeaning(locations: EditionLocation[]): Promise<LoadedMeaning | null> {
  const editions = await Promise.all(
    locations.map(({ dir, edition }) => readEditionVectors(dir, edition, modelRevision)),
  );
  const present = editions.filter((vectors) => vectors !== null);
  if (present.length === 0) return null;
  embedder ??= loadEmbedder(modelDir).catch((error: unknown) => {
    embedder = null;
    throw error;
  });
  const embed = await embedder;
  const probes: Float32Array[] = [];
  for (const text of gibberish) probes.push(await embed(text));
  return { index: buildMeaningIndex(present, probes), embed };
}

async function answer({ query, editions, limit }: MeaningRequest): Promise<MeaningReply["matches"]> {
  const locations = editions.toSorted((one, other) => one.edition.localeCompare(other.edition));
  const key = locations.map(({ edition }) => edition).join(" ");
  const pending =
    loaded.get(key) ??
    loadMeaning(locations).catch((error: unknown) => {
      loaded.delete(key);
      throw error;
    });
  loaded.set(key, pending);
  const meaning = await pending;
  if (!meaning) return null;
  const preferred = editions.map(({ edition }) => edition);
  return closestVerses(meaning.index, await meaning.embed(query), preferred, limit);
}

parentPort?.on("message", async (request: MeaningRequest) => {
  const matches = await answer(request).catch((error: unknown) => {
    console.error("verse meaning query failed", error);
    return null;
  });
  parentPort?.postMessage({ id: request.id, matches } satisfies MeaningReply);
});
