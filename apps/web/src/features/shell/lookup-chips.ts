export type ChipState = "complete" | "partial" | "bad";

export type ChipModel = {
  key: string;
  index: number;
  state: ChipState;
  label: string;
  muted: string;
  committed: boolean;
  forming: boolean;
  sib: boolean;
  desc: string;
};

export type ChipText = {
  remove: string;
  partial: string;
  bad: string;
  more: string;
  fewer: string;
};

type MoreModel = { key: "more"; more: "more" | "fewer"; hidden: number };

type ChipElement = HTMLElement & { lookupSignature?: string; lookupIndex?: number; lookupKind?: "chip" | "more" };

const collapseAbove = 6;
const shownWhenCollapsed = 5;
const birthStepMs = 30;
const birthSteps = 3;
const heightMs = 260;
const leaveMs = 150;

function reduced(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function collapseChips(models: ChipModel[], expanded: boolean): (ChipModel | MoreModel)[] {
  if (models.length <= collapseAbove) return models;
  if (expanded) return [...models, { key: "more", more: "fewer", hidden: 0 }];
  return [
    ...models.slice(0, shownWhenCollapsed),
    { key: "more", more: "more", hidden: models.length - shownWhenCollapsed },
  ];
}

function statusOf(model: ChipModel, text: ChipText): string {
  let status = model.state === "partial" || model.forming ? text.partial : model.state === "bad" ? text.bad : "";
  if (model.desc) status += `${status ? "; " : ", "}${model.desc}`;
  return status;
}

function chipInner(model: ChipModel, text: ChipText): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const words = document.createElement("span");
  words.className = "lk-text";
  if (model.muted) {
    const muted = document.createElement("span");
    muted.className = "lk-muted";
    muted.textContent = model.muted;
    words.append(muted);
  }
  const own = document.createElement("span");
  own.className = "lk-own";
  own.textContent = model.label;
  words.append(own);
  fragment.append(words);
  const status = statusOf(model, text);
  if (status) {
    const hidden = document.createElement("span");
    hidden.className = "sr-only";
    hidden.textContent = status;
    fragment.append(hidden);
  }
  return fragment;
}

function removeButton(model: ChipModel, text: ChipText): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "lk-remove";
  button.dataset.act = "remove";
  button.dataset.index = String(model.index);
  button.setAttribute("aria-label", text.remove.replace("{x}", `${model.muted}${model.label}`));
  button.textContent = "×";
  return button;
}

function makeChip(model: ChipModel | MoreModel, delay: number): ChipElement {
  const element: ChipElement = document.createElement("span");
  element.className = "lk-chip";
  element.dataset.key = model.key;
  element.setAttribute("role", "listitem");
  if (!reduced()) {
    element.dataset.born = "";
    element.style.setProperty("--delay", `${delay}ms`);
  }
  element.addEventListener("animationend", (event) => {
    if (event.target === element) element.removeAttribute("data-born");
  });
  return element;
}

function restart(element: HTMLElement, className: string) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

function flash(element: HTMLElement) {
  element.classList.add("lk-flash");
  void element.offsetWidth;
  requestAnimationFrame(() => element.classList.remove("lk-flash"));
}

function fillMore(element: ChipElement, model: MoreModel, text: ChipText) {
  const signature = `more|${model.more}|${model.hidden}`;
  if (element.lookupSignature === signature) return;
  element.dataset.more = "";
  element.removeAttribute("data-state");
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.act = "more";
  button.setAttribute("aria-expanded", model.more === "fewer" ? "true" : "false");
  button.textContent = model.more === "fewer" ? text.fewer : text.more.replace("{n}", String(model.hidden));
  element.replaceChildren(button);
  element.lookupKind = "more";
  element.lookupSignature = signature;
}

function fillChip(element: ChipElement, model: ChipModel, text: ChipText, preview: boolean) {
  const old = element.dataset.state;
  element.dataset.state = model.state;
  element.toggleAttribute("data-committed", model.committed && model.state === "bad");
  element.toggleAttribute("data-preview", preview);
  element.toggleAttribute("data-sib", model.sib);
  const signature = [model.label, model.state, model.index, model.muted, model.forming, model.desc, preview].join("|");
  if (element.lookupSignature !== signature) {
    const title = model.desc ? `${model.muted}${model.label} · ${model.desc}` : "";
    const sameChip = element.lookupKind === "chip" && element.lookupIndex === model.index;
    let label = element.querySelector<HTMLButtonElement>(".lk-label");
    if (!sameChip || !label) {
      label = document.createElement("button");
      label.type = "button";
      label.className = "lk-label";
      label.dataset.act = "select";
      label.tabIndex = -1;
      element.replaceChildren(label);
    }
    label.dataset.index = String(model.index);
    label.replaceChildren(chipInner(model, text));
    if (title) label.title = title;
    else label.removeAttribute("title");
    element.querySelector(".lk-remove")?.remove();
    if (!preview) element.append(removeButton(model, text));
    if (sameChip && old === model.state && !reduced()) restart(element, "lk-tick");
    element.removeAttribute("data-more");
    element.lookupKind = "chip";
    element.lookupIndex = model.index;
    element.lookupSignature = signature;
  }
  if (old && old !== model.state && model.state === "complete" && !reduced()) flash(element);
}

function leave(element: ChipElement) {
  element.dataset.leaving = "";
  if (reduced() || !element.animate) {
    element.remove();
    return;
  }
  const style = getComputedStyle(element);
  const animation = element.animate(
    [
      { opacity: style.opacity, transform: style.transform === "none" ? "none" : style.transform },
      { opacity: 0, transform: "scale(0.96)" },
    ],
    { duration: leaveMs, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", fill: "forwards" },
  );
  element.style.animation = "none";
  animation.onfinish = () => element.remove();
}

function markWraps(list: HTMLElement) {
  let previous: HTMLElement | null = null;
  for (const chip of list.querySelectorAll<HTMLElement>(".lk-chip:not([data-leaving])")) {
    if (previous && chip.hasAttribute("data-sib"))
      chip.toggleAttribute("data-wrap", chip.offsetTop !== previous.offsetTop);
    previous = chip;
  }
}

export function renderChips(list: HTMLElement, models: (ChipModel | MoreModel)[], text: ChipText, preview: boolean) {
  const current = [...list.querySelectorAll<ChipElement>(".lk-chip:not([data-leaving])")];
  const byKey = new Map(current.map((chip) => [chip.dataset.key, chip]));
  const seen = new Set<string>();
  const ordered: ChipElement[] = [];
  let born = 0;
  for (const model of models) {
    let element = byKey.get(model.key);
    if (!element) {
      element = makeChip(model, Math.min(born, birthSteps) * birthStepMs);
      born += 1;
    }
    if ("more" in model) fillMore(element, model, text);
    else fillChip(element, model, text, preview);
    ordered.push(element);
    seen.add(model.key);
  }
  for (const chip of current) if (!seen.has(chip.dataset.key ?? "")) leave(chip);
  let reference = list.firstChild;
  for (const element of ordered) {
    while (reference instanceof HTMLElement && reference.hasAttribute("data-leaving"))
      reference = reference.nextSibling;
    if (reference === element) reference = reference.nextSibling;
    else list.insertBefore(element, reference);
  }
  markWraps(list);
}

export function animateHeight(element: HTMLElement & { lookupTimer?: number }, mutate: () => void) {
  const from = element.getBoundingClientRect().height;
  mutate();
  element.style.transition = "none";
  element.style.height = "auto";
  const to = element.hasAttribute("data-empty") ? 0 : element.getBoundingClientRect().height;
  if (reduced() || Math.abs(from - to) < 1) {
    element.style.height = to ? "auto" : "0px";
    element.style.transition = "";
    return;
  }
  element.style.height = `${from}px`;
  void element.offsetHeight;
  element.style.transition = `height ${heightMs}ms var(--ease-reveal)`;
  element.style.height = `${to}px`;
  clearTimeout(element.lookupTimer);
  element.lookupTimer = window.setTimeout(() => {
    element.style.transition = "";
    if (!element.hasAttribute("data-empty")) element.style.height = "auto";
  }, heightMs + 30);
}

export function pressKey(block: HTMLElement | null, key: "open" | "tab") {
  const button = block?.querySelector<HTMLButtonElement & { lookupTimer?: number }>(`[data-hint="${key}"]`);
  if (!button || button.disabled) return;
  button.dataset.pressed = "";
  clearTimeout(button.lookupTimer);
  button.lookupTimer = window.setTimeout(() => button.removeAttribute("data-pressed"), 140);
}
