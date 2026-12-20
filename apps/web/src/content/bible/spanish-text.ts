import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localDataDir } from "@/content/local-data-dir";
import { spanishEdition } from "@/lib/spanish-edition";

type SpanishData = { verses: Record<string, string>; from: Record<string, string[]> };

let loaded: SpanishData | null | undefined;

function data(): SpanishData | null {
  if (loaded !== undefined) return loaded;
  if (!spanishEdition) return (loaded = null);
  const bibles = join(localDataDir, "corpus", "bibles");
  try {
    loaded = {
      verses: JSON.parse(readFileSync(join(bibles, `${spanishEdition}.json`), "utf8")) as Record<string, string>,
      from: JSON.parse(readFileSync(join(bibles, `${spanishEdition}.from-rv1909.json`), "utf8")) as Record<
        string,
        string[]
      >,
    };
  } catch {
    loaded = null;
  }
  return loaded;
}

export function spanishVerseText(contentKey: string): string | null {
  const found = data();
  const targets = found?.from[contentKey];
  if (!found || !targets || targets.length === 0) return null;
  const text = targets
    .map((key) => found.verses[key] ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

let inverse: Map<string, string[]> | null = null;

export function contentKeysOf(editionKey: string): string[] | null {
  const found = data();
  if (!found) return null;
  if (!inverse) {
    inverse = new Map();
    for (const [contentKey, targets] of Object.entries(found.from)) {
      for (const target of targets) inverse.set(target, [...(inverse.get(target) ?? []), contentKey]);
    }
  }
  return inverse.get(editionKey) ?? [];
}
