import {
  knownAnswer,
  rememberAnswer,
  requestVerses,
  type VerseAnswer,
  type WantedVerses,
} from "@/features/shell/verse-search-client";

type Pace = { kind: "typing" | "pause"; ms: number };

type VerseRequestsOptions = {
  pace: Pace;
  firstPage: number;
  onAnswer: (answer: VerseAnswer) => void;
  onFailure: (key: string) => void;
};

type Flight = { wanted: WantedVerses; controller: AbortController };

const mostInFlight = 2;
const slotPatienceMs = 150;
const retryPauseMs = 700;
const timeoutMs = 10_000;

export const extendsText = (longer: string, shorter: string) => longer.startsWith(shorter);

export class VerseRequests {
  private readonly options: VerseRequestsOptions;
  private wanted: WantedVerses | null = null;
  private flights: Flight[] = [];
  private timer = 0;
  private sentAt = -Infinity;
  private retriedKey: string | null = null;

  constructor(options: VerseRequestsOptions) {
    this.options = options;
  }

  want(wanted: WantedVerses | null) {
    clearTimeout(this.timer);
    this.wanted = wanted;
    this.retriedKey = null;
    const { pace } = this.options;
    const stillUseful = ({ wanted: { text } }: Flight) =>
      wanted !== null && (pace.kind === "pause" ? text === wanted.text : extendsText(wanted.text, text));
    for (const flight of this.flights.filter((candidate) => !stillUseful(candidate))) this.drop(flight);
    if (!wanted || this.isFlying(wanted.key)) return;
    const wait = pace.kind === "pause" ? pace.ms : Math.max(0, this.sentAt + pace.ms - performance.now());
    this.timer = window.setTimeout(() => this.sendWanted(), wait);
  }

  private isFlying(key: string) {
    return this.flights.some((flight) => flight.wanted.key === key);
  }

  private drop(flight: Flight) {
    this.flights = this.flights.filter((candidate) => candidate !== flight);
    flight.controller.abort();
  }

  private sendWanted() {
    clearTimeout(this.timer);
    const { wanted } = this;
    if (!wanted || this.isFlying(wanted.key) || knownAnswer(wanted.key)) return;
    if (this.flights.length < mostInFlight) {
      this.send(wanted);
      return;
    }
    this.timer = window.setTimeout(() => {
      const newest = this.flights.at(-1);
      if (newest) this.drop(newest);
      this.sendWanted();
    }, slotPatienceMs);
  }

  private send(wanted: WantedVerses) {
    const flight: Flight = { wanted, controller: new AbortController() };
    this.flights.push(flight);
    this.sentAt = performance.now();
    const expiry = window.setTimeout(() => flight.controller.abort(), timeoutMs);
    const land = () => {
      clearTimeout(expiry);
      if (!this.flights.includes(flight)) return false;
      this.flights = this.flights.filter((candidate) => candidate !== flight);
      return true;
    };
    requestVerses(wanted.key, { offset: 0, limit: this.options.firstPage }, flight.controller.signal).then(
      ({ answer, reusable }) => {
        const found: VerseAnswer = { ...wanted, total: answer.total, verses: answer.verses };
        if (reusable) rememberAnswer(found);
        if (!land()) return;
        this.options.onAnswer(found);
        this.sendIfWaiting(wanted.key);
      },
      () => {
        if (!land()) return;
        if (wanted.key === this.wanted?.key) this.failed(wanted);
        else this.sendIfWaiting(wanted.key);
      },
    );
  }

  private sendIfWaiting(landedKey: string) {
    const { wanted } = this;
    if (!wanted || wanted.key === landedKey || this.options.pace.kind === "pause") return;
    if (performance.now() - this.sentAt >= this.options.pace.ms) this.sendWanted();
  }

  private failed(wanted: WantedVerses) {
    if (this.retriedKey === wanted.key) {
      this.options.onFailure(wanted.key);
      return;
    }
    this.retriedKey = wanted.key;
    this.timer = window.setTimeout(() => this.sendWanted(), retryPauseMs);
  }
}
