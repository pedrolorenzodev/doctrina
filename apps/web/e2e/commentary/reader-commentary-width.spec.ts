import { expect, test, type Page } from "@playwright/test";

const chapter = "/es/biblia/mateo/16";
const panel = 'aside[data-side-panel][aria-label="Comentario de la Biblia de Navarra"]';
const edge = `${panel} [role="separator"]`;
const mark = '[data-commentary-mark="heading"][aria-label="Comentario a Mateo 16:13–20"]';

type Setup = { width?: number; tree?: "open" | "closed"; stored?: number; side?: boolean; size?: number };

async function openPanel(page: Page, { width = 1440, tree = "open", stored, side = false, size }: Setup = {}) {
  await page.addInitScript(
    ([treeState, value, sideBySide, readerSize]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("doctrina-translation", "e2e-commentary");
      if (treeState === "closed") localStorage.setItem("doctrina-tree", "closed");
      if (value) localStorage.setItem("doctrina-commentary-width", String(value));
      if (sideBySide)
        localStorage.setItem("doctrina-second-translation", JSON.stringify({ mode: "side", id: "rv1909" }));
      if (readerSize) localStorage.setItem("doctrina-reader-size", String(readerSize));
    },
    [tree, stored ?? 0, side, size ?? 0] as const,
  );
  await page.setViewportSize({ width, height: 900 });
  await page.goto(chapter);
  await page.locator(mark).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
}

const widths = (page: Page) =>
  page.evaluate((selector) => {
    const aside = document.querySelector(selector)!;
    const column = document.querySelector("[data-chapter-text]")!;
    const separator = aside.querySelector('[role="separator"]')!;
    return {
      panel: Math.round(aside.getBoundingClientRect().width),
      column: Math.round(column.getBoundingClientRect().width),
      panelLeft: Math.round(aside.getBoundingClientRect().left),
      columnRight: Math.round(column.getBoundingClientRect().right),
      now: Number(separator.getAttribute("aria-valuenow")),
      min: Number(separator.getAttribute("aria-valuemin")),
      max: Number(separator.getAttribute("aria-valuemax")),
      stored: localStorage.getItem("doctrina-commentary-width"),
    };
  }, panel);

async function drag(page: Page, by: number, steps = 20) {
  const box = (await page.locator(edge).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + 300;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1) await page.mouse.move(x + (by * step) / steps, y);
  await page.mouse.up();
}

test("the edge is a separator with its values; the maximum keeps the verse column at 25 em of the reader's text", async ({
  page,
}) => {
  await openPanel(page);
  await expect(page.locator(edge)).toHaveAttribute("aria-orientation", "vertical");
  await expect(page.locator(edge)).toHaveAttribute("aria-label", "Ancho del comentario");
  const start = await widths(page);
  expect(start).toMatchObject({ panel: 380, now: 380, min: 380, max: 1440 - 272 - 88 - 24 - 475 });
  await drag(page, -400);
  const wide = await widths(page);
  expect(wide.panel).toBe(start.max);
  expect(wide.column).toBe(475);
  expect(wide.stored).toBe(String(start.max));
});

test("tree closed at 1440 and any width from 1680 with the tree open reach the 800 px cap", async ({ page }) => {
  await openPanel(page, { tree: "closed" });
  expect((await widths(page)).max).toBe(800);
  await page.setViewportSize({ width: 1728, height: 900 });
  await page.evaluate(() => delete document.documentElement.dataset.tree);
  await expect.poll(async () => (await widths(page)).max).toBe(800);
});

test("dragging reflows the text every frame, without long frames, selection or a text jump at the reading line", async ({
  page,
}) => {
  await openPanel(page, { tree: "closed" });
  await page.evaluate(() => {
    const unit = document.getElementById("v-15")!;
    scrollTo(0, unit.getBoundingClientRect().top + scrollY - 200);
  });
  await page.waitForTimeout(400);
  const box = (await page.locator(edge).boundingBox())!;
  const x = box.x + box.width / 2;
  await page.evaluate(() => {
    const record = window as unknown as { frames: { t: number; padding: number; top: number }[]; stop: boolean };
    record.frames = [];
    record.stop = false;
    const content = document.getElementById("content")!;
    const tick = (t: number) => {
      record.frames.push({
        t,
        padding: parseFloat(getComputedStyle(content).paddingRight),
        top: document.getElementById("v-15")!.getBoundingClientRect().top,
      });
      if (!record.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(x, 400);
  await page.mouse.down();
  for (let step = 1; step <= 30; step += 1) await page.mouse.move(x - step * 12, 400);
  expect(await page.evaluate(() => "resizing" in document.documentElement.dataset)).toBe(true);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.evaluate(() => ((window as unknown as { stop: boolean }).stop = true));
  const result = await page.evaluate(() => {
    const frames = (window as unknown as { frames: { t: number; padding: number; top: number }[] }).frames;
    const gaps = frames.slice(1).map((frame, at) => frame.t - frames[at]!.t);
    const paddings = frames.map((frame) => frame.padding);
    const tops = frames.map((frame) => frame.top);
    return {
      median: [...gaps].sort((a, b) => a - b)[gaps.length >> 1]!,
      long: gaps.filter((gap) => gap > 50).length,
      grew: paddings.at(-1)! - paddings[0]!,
      monotonic: paddings.every((value, at) => at === 0 || value >= paddings[at - 1]!),
      topDrift: Math.max(...tops) - Math.min(...tops),
      selection: getSelection()?.toString() ?? "",
      resizing: "resizing" in document.documentElement.dataset,
    };
  });
  expect(result.grew).toBe(360);
  expect(result.monotonic).toBe(true);
  expect(result.median).toBeLessThan(20);
  expect(result.long).toBeLessThanOrEqual(1);
  expect(result.topDrift).toBeLessThan(2);
  expect(result.selection).toBe("");
  expect(result.resizing).toBe(false);
});

test("keyboard: arrows step 16 (Shift 64), Home and End go to the ends; double-click resets", async ({ page }) => {
  await openPanel(page, { tree: "closed" });
  await page.locator(edge).focus();
  await page.keyboard.press("ArrowLeft");
  expect((await widths(page)).panel).toBe(396);
  await page.keyboard.press("Shift+ArrowLeft");
  expect((await widths(page)).panel).toBe(460);
  await page.keyboard.press("ArrowRight");
  expect((await widths(page)).panel).toBe(444);
  await page.keyboard.press("End");
  expect((await widths(page)).panel).toBe(800);
  await page.keyboard.press("Home");
  expect((await widths(page)).panel).toBe(380);
  await page.keyboard.press("End");
  await page.locator(edge).dblclick();
  const reset = await widths(page);
  expect(reset.panel).toBe(380);
  expect(reset.stored).toBeNull();
});

test("the width is remembered and clamped on load, on window resize and when the tree opens", async ({ page }) => {
  await openPanel(page, { tree: "closed", stored: 750 });
  expect((await widths(page)).panel).toBe(750);
  await page.setViewportSize({ width: 1290, height: 900 });
  await expect.poll(async () => (await widths(page)).panel).toBe(1290 - 88 - 24 - 475);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await widths(page)).panel).toBe(750);
  await page.evaluate(() => delete document.documentElement.dataset.tree);
  await expect.poll(async () => (await widths(page)).panel).toBe(1440 - 272 - 88 - 24 - 475);
  expect((await widths(page)).stored).toBe("750");
});

test("two translations side by side keep two 16 em columns; a larger text size lowers the maximum", async ({
  page,
}) => {
  await openPanel(page, { width: 1728, side: true });
  await expect(page.locator('[data-chapter-text][data-second="side"]')).toBeVisible();
  expect((await widths(page)).max).toBe(1728 - 272 - 88 - 24 - (2 * 16 * 19 + 40));
  await page.evaluate(() => document.documentElement.style.setProperty("--text-reader", "23px"));
  await expect.poll(async () => (await widths(page)).max).toBe(1728 - 272 - 88 - 24 - (2 * 16 * 23 + 40));
});

test("the edge darkens only after a short hover and never shows on its own", async ({ page }) => {
  await openPanel(page, { tree: "closed" });
  const line = page.locator(`${edge} > span`);
  expect(await line.evaluate((element) => getComputedStyle(element).opacity)).toBe("0");
  await page.locator(edge).hover();
  await expect.poll(() => line.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
  expect(await page.locator(edge).evaluate((element) => getComputedStyle(element).cursor)).toBe("col-resize");
  const size = (await page.locator(edge).boundingBox())!;
  expect(size.width).toBe(10);
});

test("below 1280 the panel is a sheet and the stored width does not apply", async ({ page }) => {
  await openPanel(page, { width: 1100, stored: 700 });
  const box = (await page.locator(panel).boundingBox())!;
  expect(Math.round(box.width)).toBe(1100);
  await expect(page.locator(edge)).toBeHidden();
});

test("widening never swaps the open comment, and brings its verses back if the reflow pushed them away", async ({
  page,
}) => {
  await openPanel(page);
  await page.evaluate(() => {
    const unit = document.getElementById("v-13")!;
    scrollTo(0, unit.getBoundingClientRect().top + scrollY - innerHeight + 160);
  });
  await page.waitForTimeout(400);
  await drag(page, -400);
  await page.waitForTimeout(1500);
  await expect(page.locator(`${panel} [data-commentary-body]`)).toHaveAttribute("data-commentary-body", "4");
  const visible = await page.evaluate(() =>
    [13, 14, 15, 16, 17, 18, 19, 20].some((verse) => {
      const rect = document.getElementById(`v-${verse}`)!.getBoundingClientRect();
      return rect.bottom > 120 && rect.top < innerHeight - 8;
    }),
  );
  expect(visible).toBe(true);
});
