import { sidePanelBreakpoints } from "@/components/side-panel";
import { scrollToY } from "@/lib/scroll";

const nearTopPx = 40;
const nearBottomPx = 80;

export const isSheetLayout = () => !matchMedia(sidePanelBreakpoints.xl).matches;

export function barsBottom(): number {
  let bottom = 0;
  for (const bar of [document.querySelector("header"), document.querySelector("[data-reader-strip]")]) {
    if (!bar) continue;
    const rect = bar.getBoundingClientRect();
    if (rect.top <= 1 + bottom && rect.bottom > bottom) bottom = rect.bottom;
  }
  return bottom;
}

export const topEdge = () => barsBottom() + (innerWidth >= 640 ? 33 : 16);

export function visibleBottom(panel: HTMLElement | null): number {
  if (panel?.dataset.open === "true" && isSheetLayout()) return innerHeight - panel.offsetHeight;
  return innerHeight;
}

export function bringIntoView(element: HTMLElement | null, panel: HTMLElement | null, always = false): void {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  const edge = topEdge();
  if (!always && rect.top >= edge - nearTopPx && rect.top < visibleBottom(panel) - nearBottomPx) return;
  scrollToY(scrollY + rect.top - edge);
}
