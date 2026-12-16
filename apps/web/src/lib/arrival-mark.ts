const holdMs = 2000;

let current: { elements: HTMLElement[]; timer: number } | null = null;

function unmark(elements: HTMLElement[]) {
  for (const element of elements) element.removeAttribute("data-marked");
}

export function markArrival(target: HTMLElement | HTMLElement[]): void {
  const elements = Array.isArray(target) ? target : [target];
  if (current) {
    clearTimeout(current.timer);
    unmark(current.elements);
  }
  for (const element of elements) element.dataset.marked = "";
  const timer = window.setTimeout(() => {
    unmark(elements);
    current = null;
  }, holdMs);
  current = { elements, timer };
}

export function clearArrival(): void {
  if (!current) return;
  clearTimeout(current.timer);
  unmark(current.elements);
  current = null;
}
