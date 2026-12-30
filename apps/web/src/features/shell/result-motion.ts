import { flipList } from "@/lib/list-motion";

const flipId = "flip";
const exitWaitMs = 120;

type Rise = { item: HTMLElement; top: number; keyframes: Keyframe[]; timing: EffectTiming; at: number };

function runningRises(list: HTMLElement): Rise[] {
  return ([...list.children] as HTMLElement[]).flatMap((item) =>
    item.getAnimations().flatMap((animation) => {
      const effect = animation.effect;
      if (animation.id !== flipId || !(effect instanceof KeyframeEffect)) return [];
      const keyframes = effect.getKeyframes();
      if (!keyframes.some((frame) => "opacity" in frame)) return [];
      return [
        { item, top: item.offsetTop, keyframes, timing: effect.getTiming(), at: Number(animation.currentTime ?? 0) },
      ];
    }),
  );
}

export function changeResults(list: HTMLElement, ghosts: HTMLElement, mutate: () => void) {
  const rises = runningRises(list);
  const before = new Set(list.children);
  flipList(list, ghosts, mutate);
  for (const { item, top, keyframes, timing, at } of rises) {
    if (!item.isConnected) continue;
    const inPlace = item.offsetTop === top;
    if (inPlace) for (const animation of item.getAnimations()) if (animation.id === flipId) animation.cancel();
    const rise = item.animate(inPlace ? keyframes : [{ opacity: 0 }, { opacity: 1 }], timing);
    rise.id = flipId;
    rise.currentTime = at;
  }
  const nothingLeaves = [...before].every((item) => item.isConnected);
  if (!nothingLeaves) return;
  for (const item of list.children) {
    if (before.has(item)) continue;
    for (const animation of item.getAnimations()) {
      if (animation.id === flipId) animation.currentTime = exitWaitMs;
    }
  }
}

const guardMs = 250;
const shiftedAt = new WeakMap<Element, number>();

export function arriveResults(list: HTMLElement, ghosts: HTMLElement, mutate: () => void) {
  const before = new Map([...list.children].map((item) => [item, (item as HTMLElement).offsetTop]));
  changeResults(list, ghosts, mutate);
  const now = performance.now();
  for (const item of list.children) {
    if (before.get(item) !== (item as HTMLElement).offsetTop) shiftedAt.set(item, now);
  }
}

export function justShifted(item: Element | null): boolean {
  const at = item ? shiftedAt.get(item) : undefined;
  return at !== undefined && performance.now() - at < guardMs;
}
