const maxSteps = 8;
const fadeMs = 240;

export function showCommentaryRange(root: HTMLElement | null, idPrefix: string, verses: number[] | null): void {
  if (!root) return;
  const key = verses ? verses.join(",") : "";
  if ((root.dataset.commentaryShown ?? "") === key) return;
  if (key) root.dataset.commentaryShown = key;
  else delete root.dataset.commentaryShown;
  const units = (verses ?? []).flatMap((verse) => {
    const unit = document.getElementById(`${idPrefix}v-${verse}`);
    return unit && root.contains(unit) ? [unit] : [];
  });
  const kept = new Set(units);
  for (const unit of root.querySelectorAll<HTMLElement>("p[data-commentary-range]")) {
    if (kept.has(unit)) continue;
    delete unit.dataset.commentaryOn;
    window.setTimeout(() => {
      if (unit.dataset.commentaryOn !== undefined) return;
      delete unit.dataset.commentaryRange;
      unit.style.removeProperty("--range-step");
    }, fadeMs);
  }
  const fresh = units.filter((unit) => unit.dataset.commentaryOn === undefined);
  units.forEach((unit, at) => {
    unit.dataset.commentaryRange =
      units.length === 1 ? "only" : at === units.length - 1 ? "last" : at === 0 ? "first" : "mid";
    unit.style.setProperty("--range-step", String(Math.min(at, maxSteps)));
  });
  if (fresh.length === 0) return;
  void root.offsetHeight;
  for (const unit of fresh) unit.dataset.commentaryOn = "";
}
