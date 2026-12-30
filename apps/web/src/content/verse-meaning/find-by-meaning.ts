import { access } from "node:fs/promises";
import { join } from "node:path";
import model from "@data/sources/verse-meaning-model.json" with { type: "json" };
import { extraBibleEditions } from "@/content/bible/local-source";
import { localDataDir } from "@/content/local-data-dir";
import { askMeaningThread } from "@/content/verse-meaning/meaning-thread";
import type { EditionLocation } from "@/content/verse-meaning/meaning-messages";
import type { MeaningMatch } from "@/content/verse-meaning/verse-index";

export type MeaningOptions = { editions: readonly string[]; limit: number };

const modelDir = join(localDataDir, "models", model.dir);
const biblesDir = join(localDataDir, "corpus", "bibles");
const cacheLimit = 200;
const minimumLetters = 4;
const recent = new Map<string, MeaningMatch[]>();

function remember(key: string, matches: MeaningMatch[]): MeaningMatch[] {
  recent.delete(key);
  recent.set(key, matches);
  if (recent.size > cacheLimit) recent.delete(recent.keys().next().value!);
  return matches;
}

async function locateEditions(ids: readonly string[]): Promise<EditionLocation[]> {
  const extra = await extraBibleEditions();
  return ids.map((id) => ({ edition: id, dir: extra.find((entry) => entry.id === id)?.dir ?? biblesDir }));
}

const hasModel = () =>
  Promise.all(model.files.map(({ file }) => access(join(modelDir, file)))).then(
    () => true,
    () => false,
  );

export async function findByMeaning(query: string, options: MeaningOptions): Promise<MeaningMatch[] | null> {
  const words = query.replace(/\s+/g, " ").trim();
  const key = JSON.stringify([words, options.limit, ...options.editions]);
  const known = recent.get(key);
  if (known) return remember(key, known);
  try {
    if (!(await hasModel())) return null;
    if ((words.match(/\p{L}/gu)?.length ?? 0) < minimumLetters) return [];
    const editions = await locateEditions(options.editions);
    const matches = await askMeaningThread({ modelDir, modelRevision: model.revision }, words, editions, options.limit);
    return matches && remember(key, matches);
  } catch (error) {
    console.error("verse meaning failed", error);
    return null;
  }
}
