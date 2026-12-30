import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type VectorManifest = {
  edition: string;
  modelRevision: string;
  dimensions: number;
  sources: Record<string, string>;
  ids: string[];
};

export type EditionVectors = {
  edition: string;
  dimensions: number;
  ids: string[];
  values: Int8Array;
  norms: Float32Array;
};

export const vectorPaths = (dir: string, edition: string) => ({
  manifest: join(dir, `${edition}.vectors.json`),
  values: join(dir, `${edition}.vectors.bin`),
});

export async function hashEditionSources(dir: string, edition: string): Promise<Record<string, string>> {
  const hashes: Record<string, string> = {};
  for (const file of [`${edition}.json`, `${edition}.display.json`]) {
    const bytes = await readFile(/* turbopackIgnore: true */ join(dir, file)).catch(() => null);
    if (bytes) hashes[file] = createHash("sha256").update(bytes).digest("hex");
  }
  return hashes;
}

export function quantize(vector: Float32Array): Int8Array {
  const largest = vector.reduce((max, value) => Math.max(max, Math.abs(value)), 0) || 1;
  return Int8Array.from(vector, (value) => Math.round((value / largest) * 127));
}

function rowNorms(values: Int8Array, dimensions: number): Float32Array {
  return Float32Array.from({ length: values.length / dimensions }, (_, row) => {
    let sum = 0;
    for (let index = row * dimensions; index < (row + 1) * dimensions; index++) sum += values[index]! ** 2;
    return Math.sqrt(sum) || 1;
  });
}

export async function readEditionVectors(
  dir: string,
  edition: string,
  modelRevision: string,
): Promise<EditionVectors | null> {
  const paths = vectorPaths(dir, edition);
  const manifestText = await readFile(/* turbopackIgnore: true */ paths.manifest, "utf8").catch(() => null);
  if (manifestText === null) return null;
  const manifest = JSON.parse(manifestText) as VectorManifest;
  const [bytes, sources] = await Promise.all([
    readFile(/* turbopackIgnore: true */ paths.values),
    hashEditionSources(dir, edition),
  ]);
  const { dimensions, ids } = manifest;
  const isCurrent =
    manifest.modelRevision === modelRevision &&
    bytes.byteLength === ids.length * dimensions &&
    JSON.stringify(sources) === JSON.stringify(manifest.sources);
  if (!isCurrent) return null;
  const values = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    edition,
    dimensions,
    ids,
    values,
    norms: rowNorms(values, dimensions),
  };
}
