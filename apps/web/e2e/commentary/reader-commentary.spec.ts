import { expect, test, type Page } from "@playwright/test";
import { horizontalOverflow } from "../helpers";

const chapter = "/es/biblia/mateo/16";
const panel = 'aside[data-side-panel][aria-label="Comentario de la Biblia de Navarra"]';
const body = `${panel} [data-commentary-body]`;
const headingMark = (reference: string) => `[data-commentary-mark="heading"][aria-label="Comentario a ${reference}"]`;
const verseMark = (verse: number) => `#v-${verse} [data-commentary-mark="verse"]`;
const edge = `${panel} [role="separator"]`;
const title = `${panel} .text-panel-reference`;

type Setup = { width?: number; height?: number; tree?: "open" | "closed"; first?: string; notes?: unknown[] };

async function openChapter(
  page: Page,
  { width = 1440, height = 900, tree = "open", first = "e2e-commentary", notes }: Setup = {},
) {
  await page.addInitScript(
    ([edition, treeState, seeded]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("doctrina-translation", edition as string);
      if (treeState === "closed") localStorage.setItem("doctrina-tree", "closed");
      if (seeded) localStorage.setItem("doctrina-notes", JSON.stringify(seeded));
    },
    [first, tree, notes ?? null] as const,
  );
  await page.setViewportSize({ width, height });
  await page.goto(chapter);
}

const rangeOn = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("p[data-commentary-on]")].map((unit) => Number(unit.id.slice(2))),
  );

test("marks: «Comentario» under each section heading before the parallels, the book beside a verse comment, none for overviews", async ({
  page,
}) => {
  await openChapter(page);
  await expect(page.locator('[data-commentary-mark="heading"]')).toHaveCount(3);
  await expect(page.locator('[data-commentary-mark="verse"]')).toHaveCount(2);
  await expect(page.locator(verseMark(18))).toHaveAttribute("aria-label", "Comentario a Mateo 16:18");
  await expect(page.locator(verseMark(24))).toHaveAttribute("aria-label", "Comentario a Mateo 16:24–26");
  const line = page.locator("p[data-commentary-line]").nth(1);
  await expect(line.locator("button").first()).toContainText("Comentario");
  await expect(line.locator("a")).toHaveText(["Mc 8,27-30", "Lc 9,18-21"]);
  const geometry = await line.evaluate((element) => {
    const mark = element.querySelector("button")!.getBoundingClientRect();
    const bar = element.querySelector("span > span[aria-hidden]")!.getBoundingClientRect();
    const link = element.querySelector("a")!.getBoundingClientRect();
    return {
      barWidth: bar.width,
      barHeight: bar.height,
      gapMark: bar.left - mark.right,
      gapLink: link.left - bar.right,
    };
  });
  expect(geometry.barWidth).toBe(1);
  expect(geometry.barHeight).toBe(12);
  expect(Math.round(geometry.gapLink)).toBe(14);
  await expect(page.locator("p[data-commentary-line]").nth(2).locator("span[aria-hidden]")).toHaveCount(0);
  const verse = await page.locator("#v-18").evaluate((unit) => ({
    indent: getComputedStyle(unit).textIndent,
    book:
      unit.querySelector("[data-commentary-mark]")!.getBoundingClientRect().left - unit.getBoundingClientRect().left,
  }));
  expect(verse.indent).toBe("23px");
  expect(verse.book).toBe(12);
});

test("hovering a mark draws the 2 px cite bar beside the verses it covers, and it leaves when the pointer does", async ({
  page,
}) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).hover();
  await expect.poll(() => rangeOn(page)).toEqual([13, 14, 15, 16, 17, 18, 19, 20]);
  const bar = await page.locator("#v-13").evaluate((unit) => {
    const style = getComputedStyle(unit, "::after");
    return {
      width: style.width,
      left: style.left,
      color: style.backgroundColor,
      delay: getComputedStyle(unit, "::after").transitionDelay,
    };
  });
  expect(bar.width).toBe("2px");
  expect(bar.left).toBe("-28px");
  const steps = await page.evaluate(() =>
    [13, 20].map(
      (verse) => getComputedStyle(document.getElementById(`v-${verse}`)!, "::after").transitionDelay.split(",")[0],
    ),
  );
  expect(steps).toEqual(["0s", "0.14s"]);
  await page.mouse.move(5, 500);
  await expect.poll(() => rangeOn(page)).toEqual([]);
});

test("opening shows the reference, the source, the section title, the text with its links and italics, the related list and the pager", async ({
  page,
}) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await expect(page.locator(headingMark("Mateo 16:13–20"))).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(title)).toContainText("Mateo 16:13–20");
  await expect(page.locator(body).locator("p").first()).toHaveText("Comentario de la Biblia de Navarra");
  await expect(page.locator(body).locator("h3")).toHaveText("Segunda sección de prueba");
  await expect(page.locator(body).locator(".link-cite")).toHaveText(["v. 14", "16,2-4"]);
  await expect(page.locator(body)).toContainText("Jn 6,68");
  const italic = await page
    .locator(body)
    .locator("em")
    .evaluate(async (element) => {
      await document.fonts.ready;
      const style = getComputedStyle(element);
      return {
        style: style.fontStyle,
        synthesis: style.fontSynthesisStyle,
        faces: [...document.fonts].some(
          (face) => face.style === "italic" && face.status === "loaded" && face.family.includes("Source Serif"),
        ),
      };
    });
  expect(italic.style).toBe("italic");
  expect(italic.faces).toBe(true);
  await expect(page.locator(`${body} section li`)).toHaveText([
    /^Mateo 4:12–16:20Comentario de conjunto de prueba/,
    /^Mateo 16:18Comentario de prueba de un solo/,
  ]);
  await expect(page.locator(`${body} nav button`)).toHaveText([
    "Comentario anteriorMateo 16:1–12",
    "Comentario siguienteMateo 16:18",
  ]);
  await expect(page.locator(`${body} p[data-commentary-range]`)).toHaveCount(0);
  await expect.poll(() => rangeOn(page)).toEqual([13, 14, 15, 16, 17, 18, 19, 20]);
  expect(await horizontalOverflow(page)).toBe(0);
});

test("switching from the pager slides the old comment out 16 px and the new one in from the other side", async ({
  page,
}) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "4");
  const frames = await page.evaluate(
    () =>
      new Promise<{ t: number; x: number; o: number; id: string }[]>((resolve) => {
        const out: { t: number; x: number; o: number; id: string }[] = [];
        const start = performance.now();
        const element = document.querySelector<HTMLElement>("[data-commentary-body]")!;
        [...document.querySelectorAll<HTMLButtonElement>("[data-commentary-body] nav button")].at(-1)!.click();
        const tick = () => {
          const style = getComputedStyle(element);
          out.push({
            t: performance.now() - start,
            x: new DOMMatrix(style.transform).m41,
            o: Number(style.opacity),
            id: element.dataset.commentaryBody ?? "",
          });
          if (performance.now() - start < 520) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
  );
  const leaving = frames.filter((frame) => frame.id === "4");
  const entering = frames.filter((frame) => frame.id === "5");
  expect(Math.min(...leaving.map((frame) => frame.x))).toBeLessThanOrEqual(-12);
  expect(entering[0]!.x).toBeGreaterThan(8);
  expect(entering.at(-1)!.x).toBe(0);
  expect(entering.at(-1)!.o).toBe(1);
  expect(entering[0]!.t).toBeGreaterThanOrEqual(120);
  await expect(page.locator(title)).toContainText("Mateo 16:18");
  await expect.poll(() => rangeOn(page)).toEqual([18]);
});

test("PDF line breaks are joined with a space and a verse range in the text is a link", async ({ page }) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:1–12")).click();
  await expect(page.locator(body).locator("div[lang] > p").first()).toHaveText(
    "Comentario de prueba de la primera sección. Remite a los vv. 5-7 y sigue en una línea unida por el salto del PDF.",
  );
  await expect(page.locator(body).locator(".link-cite")).toHaveText(["vv. 5-7"]);
  await expect(page.locator(`${body} nav button`)).toHaveText(["Comentario siguienteMateo 16:13–20"]);
  await expect(page.locator(`${body} nav button`)).toHaveClass(/col-start-2/);
});

test("a related row opens that comment; an overview comment draws its range but has no mark", async ({ page }) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await page.locator(`${body} section li button`).first().click();
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "1");
  await expect(page.locator(title)).toContainText("Mateo 4:12–16:20");
  await expect.poll(() => rangeOn(page)).toHaveLength(20);
});

test("a reference inside the comment lands on its verses with the site's arrival mark", async ({ page }) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await page.locator(`${body} .link-cite`, { hasText: "16,2-4" }).click();
  await expect(page.locator("#v-2")).toHaveAttribute("data-marked", "");
  await expect(page.locator("#v-4")).toHaveAttribute("data-marked", "");
  await expect(page.locator("#v-5")).not.toHaveAttribute("data-marked", "");
  await expect
    .poll(() => page.locator("#v-2").evaluate((unit) => Math.round(unit.getBoundingClientRect().top)), {
      timeout: 3000,
    })
    .toBeLessThan(200);
  await page.locator(`${body} .link-cite`, { hasText: "v. 14" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#v-14")).toHaveAttribute("data-marked", "");
});

test("keyboard: Enter opens with focus in the panel, Esc closes and gives focus back to the mark; tapping the open mark closes", async ({
  page,
}) => {
  await openChapter(page);
  await page.locator(verseMark(18)).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await expect(page.locator(panel)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(panel)).toHaveAttribute("data-open", "false");
  await expect(page.locator(verseMark(18))).toBeFocused();
  await page.locator(verseMark(18)).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await expect(page.locator(panel)).not.toBeFocused();
  await page.locator(verseMark(18)).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "false");
});

test("your note cards hide while the comment is open; a verse with both shows number, book, pen and its line starts 46 px in", async ({
  page,
}) => {
  const base = { book: "Matt", chapter: 16, quote: null, from: null, to: null, createdAt: 1, updatedAt: 1 };
  const notes = [
    {
      ...base,
      id: "n1",
      scope: "unit",
      translationId: "e2e-commentary",
      verse: 18,
      verseTo: 18,
      text: "Nota de prueba.",
    },
  ];
  await openChapter(page, { width: 1600, tree: "closed", notes });
  await expect(page.locator("[data-note-card]")).toHaveCount(1);
  await expect(page.locator("[data-note-card]")).toBeVisible();
  const marks = await page.locator("#v-18").evaluate((unit) => {
    const left = unit.getBoundingClientRect().left;
    return {
      book: unit.querySelector("[data-commentary-mark]")!.getBoundingClientRect().left - left,
      pen: unit.querySelector("[data-note-pen]")!.getBoundingClientRect().left - left,
      indent: getComputedStyle(unit).textIndent,
    };
  });
  expect(marks).toEqual({ book: 12, pen: 35, indent: "46px" });
  await page.locator(verseMark(18)).click();
  await expect(page.locator("[data-note-cards]")).toHaveCount(0);
  await expect(page.locator("[data-note-card]")).toBeHidden();
  await page.locator(`${panel} button[aria-label="Cerrar"]`).click();
  await expect(page.locator("[data-note-card]")).toBeVisible();
});

test("the verse panel and the comment never show together", async ({ page }) => {
  await openChapter(page);
  await page.locator(verseMark(18)).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await page.locator("#v-15 [data-verse-text]").click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "false");
  await expect(page.locator('aside[data-side-panel][aria-label="Detalle del versículo"]')).toHaveAttribute(
    "data-open",
    "true",
  );
  await page.locator(verseMark(18)).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await expect(page.locator('aside[data-side-panel][aria-label="Detalle del versículo"]')).toHaveAttribute(
    "data-open",
    "false",
  );
});

test("the panel follows the reading: when none of its verses is in view it fades to the innermost comment at 35 %", async ({
  page,
}) => {
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:1–12")).click();
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "3");
  await page.evaluate(() => {
    const unit = document.getElementById("v-25")!;
    scrollTo(0, unit.getBoundingClientRect().top + scrollY - innerHeight * 0.3);
  });
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "7", { timeout: 3000 });
  await page.evaluate(() => {
    const unit = document.getElementById("v-22")!;
    scrollTo(0, unit.getBoundingClientRect().top + scrollY - innerHeight * 0.3);
  });
  await page.waitForTimeout(400);
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "7");
});

test("only while the commentary edition is the first translation", async ({ page }) => {
  await openChapter(page, { first: "rv1909" });
  await expect(page.locator("[data-chapter-text]").first()).toBeVisible();
  await expect(page.locator("[data-commentary-mark]")).toHaveCount(0);
  await expect(page.locator(panel)).toHaveCount(0);
});

test("on a phone the comment opens in the half sheet, with no resize edge and no overflow", async ({ page }) => {
  await openChapter(page, { width: 390, height: 844 });
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await expect(page.locator(panel)).toHaveAttribute("data-open", "true");
  await page.waitForTimeout(500);
  const box = (await page.locator(panel).boundingBox())!;
  expect(Math.round(box.height)).toBe(Math.round(844 * 0.52));
  expect(Math.round(box.y + box.height)).toBe(844);
  await expect(page.locator(edge)).toBeHidden();
  expect(await horizontalOverflow(page)).toBe(0);
});

test("reduced motion: the comment changes at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openChapter(page);
  await page.locator(headingMark("Mateo 16:13–20")).click();
  await page.locator(`${body} nav button`).last().click();
  await expect(page.locator(body)).toHaveAttribute("data-commentary-body", "5", { timeout: 50 });
});
