import type { Fragment, Segment } from "@doctrina/core/search-match";

type Range = [number, number];

const leadShare = 0.25;
const edgeMarks = /[«»\s]/;

function cleanRanges(marks: readonly Range[], length: number): Range[] {
  const merged: Range[] = [];
  for (const [from, to] of [...marks].sort((a, b) => a[0] - b[0])) {
    const start = Math.max(0, from);
    const end = Math.min(length, to);
    if (end <= start) continue;
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

function windowStart(ranges: Range[], length: number, room: number): number {
  let best = 0;
  let bestCovered = -1;
  for (const [from] of ranges) {
    const start = Math.max(0, Math.min(from - Math.round(room * leadShare), length - room));
    const covered = ranges.filter(([a, b]) => a >= start && b <= start + room).reduce((sum, [a, b]) => sum + b - a, 0);
    if (covered > bestCovered) {
      best = start;
      bestCovered = covered;
    }
  }
  return best;
}

export function verseExcerpt(text: string, marks: readonly Range[], room: number): Fragment {
  const ranges = cleanRanges(marks, text.length);
  let from = 0;
  let to = text.length;
  if (text.length > room) {
    from = windowStart(ranges, text.length, room);
    to = Math.min(text.length, from + room);
    const firstMark = ranges.find(([a]) => a >= from)?.[0] ?? to;
    const lastMark = ranges.findLast(([, b]) => b <= to)?.[1] ?? from;
    if (from > 0) {
      const space = text.indexOf(" ", from);
      if (space !== -1 && space < firstMark) from = space + 1;
    }
    if (to < text.length) {
      const space = text.lastIndexOf(" ", to);
      if (space >= lastMark && space > from) to = space;
    }
  }
  const cutStart = from > 0;
  const cutEnd = to < text.length;
  while (from < to && edgeMarks.test(text[from]!)) from += 1;
  while (to > from && edgeMarks.test(text[to - 1]!)) to -= 1;
  const segments: Segment[] = [];
  let at = from;
  for (const [a, b] of ranges) {
    const start = Math.max(a, from);
    const end = Math.min(b, to);
    if (end <= start) continue;
    if (start > at) segments.push({ text: text.slice(at, start), marked: false });
    segments.push({ text: text.slice(start, end), marked: true });
    at = end;
  }
  if (at < to) segments.push({ text: text.slice(at, to), marked: false });
  return { segments, cutStart, cutEnd };
}
