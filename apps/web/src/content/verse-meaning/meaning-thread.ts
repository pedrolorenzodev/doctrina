import { Worker } from "node:worker_threads";
import type {
  EditionLocation,
  MeaningReply,
  MeaningRequest,
  MeaningWorkerData,
} from "@/content/verse-meaning/meaning-messages";
import type { MeaningMatch } from "@/content/verse-meaning/verse-index";

type Settle = (matches: MeaningMatch[] | null) => void;

const replyTimeout = 20_000;
const idleTimeout = 10 * 60_000;
const retryDelay = 5 * 60_000;

let worker: Worker | null = null;
let idleTimer: NodeJS.Timeout | undefined;
let retryAt = 0;
let lastId = 0;
const waiting = new Map<number, Settle>();

function stopWorker(): void {
  const stopped = worker;
  worker = null;
  clearTimeout(idleTimer);
  for (const settle of waiting.values()) settle(null);
  void stopped?.terminate();
}

function failWorker(failed: Worker): void {
  if (worker !== failed) return;
  retryAt = Date.now() + retryDelay;
  stopWorker();
}

function startWorker(data: MeaningWorkerData): Worker {
  const started = new Worker(new URL("./meaning-worker.ts", import.meta.url), { workerData: data });
  started.on("message", ({ id, matches }: MeaningReply) => waiting.get(id)?.(matches));
  started.on("error", (error) => {
    console.error("verse meaning worker failed", error);
    failWorker(started);
  });
  started.on("exit", () => failWorker(started));
  started.unref();
  return started;
}

export function askMeaningThread(
  data: MeaningWorkerData,
  query: string,
  editions: EditionLocation[],
  limit: number,
): Promise<MeaningMatch[] | null> {
  if (Date.now() < retryAt) return Promise.resolve(null);
  worker ??= startWorker(data);
  const asked = worker;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(stopWorker, idleTimeout).unref();
  const id = ++lastId;
  return new Promise((resolve) => {
    const timer = setTimeout(() => failWorker(asked), replyTimeout).unref();
    waiting.set(id, (matches) => {
      clearTimeout(timer);
      waiting.delete(id);
      resolve(matches);
    });
    asked.postMessage({ id, query, editions, limit } satisfies MeaningRequest);
  });
}
