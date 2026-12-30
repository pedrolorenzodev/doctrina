import type { MeaningMatch } from "@/content/verse-meaning/verse-index";

export type EditionLocation = { edition: string; dir: string };
export type MeaningRequest = { id: number; query: string; editions: EditionLocation[]; limit: number };
export type MeaningReply = { id: number; matches: MeaningMatch[] | null };
export type MeaningWorkerData = { modelDir: string; modelRevision: string };
