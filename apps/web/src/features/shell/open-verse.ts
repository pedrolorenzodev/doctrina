import { markArrival } from "@/lib/arrival-mark";
import { scrollToLayoutPosition } from "@/lib/scroll";

type ChapterPlace = { book: string; chapter: number };

const versesInHash = /^#v-(\d+)(?:-(\d+))?$/;

function versesIn(section: HTMLElement, hash: string): HTMLElement[] {
  const [, from = "", to = from] = versesInHash.exec(hash) ?? [];
  const verses: HTMLElement[] = [];
  for (let number = Number(from); from && number <= Number(to); number += 1) {
    const verse = section.querySelector<HTMLElement>(`[id$="v-${number}"]`);
    if (verse) verses.push(verse);
  }
  return verses;
}

function afterReaderSettles(act: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(act));
}

function jumpAndAnchorReader(element: HTMLElement) {
  scrollToLayoutPosition(element, true);
  dispatchEvent(new Event("scroll"));
}

export function openInReader(href: string, { book, chapter }: ChapterPlace, push: (href: string) => void) {
  const target = new URL(href, location.origin);
  if (target.pathname !== location.pathname || target.search !== location.search) {
    push(href);
    return;
  }
  afterReaderSettles(() => {
    const section = document.querySelector<HTMLElement>(`[data-stream-chapter="${book}/${chapter}"]`);
    if (!section) {
      push(href);
      return;
    }
    if (!target.hash) {
      if (section === document.querySelector("[data-stream-chapter]")) scrollTo({ top: 0 });
      else jumpAndAnchorReader(section);
      return;
    }
    const verses = versesIn(section, target.hash);
    const [first] = verses;
    if (!first) {
      push(href);
      return;
    }
    if (location.href !== target.href) history.pushState(history.state, "", href);
    jumpAndAnchorReader(first);
    markArrival(verses);
  });
}
