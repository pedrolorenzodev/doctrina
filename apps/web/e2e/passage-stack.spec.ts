import { expect, test, type Page } from "@playwright/test";

const main = "/es/biblia/leer?p=john.6.53;gal.1;mal.1.11";

const block = (page: Page, index: number) => page.locator(`#p${index}`);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test("one block per passage, exactly the verses asked, in the typed order", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  await expect(page.locator("main h1")).toHaveText("Pasajes");
  await expect(page.locator(".lk-query")).toHaveText("Juan 6:53; Gálatas 1; Malaquías 1:11");
  await expect(page.locator(".lk-pass")).toHaveText(["Juan 6:53", "Gálatas 1", "Malaquías 1:11"]);
  await expect(block(page, 0).locator(".lk-ref")).toHaveText("Juan 6:53");
  await expect(block(page, 0).locator(".lk-tr")).toHaveText("Reina-Valera 1909");
  await expect(block(page, 0).locator("p[data-requested]")).toHaveCount(1);
  await expect(block(page, 0).locator("p[data-requested] [data-verse-text]")).toContainText("Si no comiereis");
  await expect(block(page, 1).locator("p[data-requested]")).toHaveCount(24);
  await expect(page.locator(".lk-head, .lk-nav, .lk-query").getByText("Copiar enlace")).toHaveCount(0);
});

test("wide content puts the reference in a sticky rail; narrow content stacks it on top", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  expect(await block(page, 1).evaluate((element) => getComputedStyle(element).display)).toBe("grid");
  await page.mouse.wheel(0, 900);
  await expect
    .poll(() =>
      block(page, 1)
        .locator(".lk-head")
        .evaluate((element) => Math.round(element.getBoundingClientRect().top)),
    )
    .toBeGreaterThan(150);
  await page.setViewportSize({ width: 820, height: 900 });
  await expect.poll(() => block(page, 1).evaluate((element) => getComputedStyle(element).display)).toBe("block");
});

test("«Leer el capítulo completo» opens the chapter in place and «Volver al pasaje» brings the passage back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  const first = block(page, 0);
  const hidden = first.locator(".lookup-collapse").first();
  expect(await hidden.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThan(1);
  await first.getByRole("button", { name: "Leer el capítulo completo" }).click();
  await expect(first).toHaveAttribute("data-full", "");
  await expect.poll(() => hidden.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(500);
  await page.mouse.wheel(0, 2400);
  await first.getByRole("button", { name: "Volver al pasaje" }).click();
  await expect(first).not.toHaveAttribute("data-full", "");
  await expect
    .poll(async () => {
      const top = await first.evaluate((element) => element.getBoundingClientRect().top);
      return top > 60 && top < 200;
    })
    .toBe(true);
});

test("the passage list follows the reading and jumps to a passage", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  await expect(page.locator(".lk-pass").first()).toHaveAttribute("aria-current", "true");
  await page.locator(".lk-pass").nth(2).click();
  await expect(page.locator(".lk-pass").nth(2)).toHaveAttribute("aria-current", "true");
  await expect
    .poll(() =>
      block(page, 2).evaluate(
        (element) =>
          element.getBoundingClientRect().top < 260 ||
          scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
      ),
    )
    .toBe(true);
});

test("a verse in a passage opens the same verse panel as the reader", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  await block(page, 0).locator("p[data-requested] [data-verse-text]").click();
  const panel = page.locator('aside[data-side-panel][aria-label="Detalle del versículo"]');
  await expect(panel).toHaveAttribute("data-open", "true");
  await expect(panel.locator("> div:first-of-type span")).toHaveText(/Juan\s6:53/);
});

test("overlaps, duplicates, whole books and unknown parts are explained", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/biblia/leer?p=john.6.50-58;john.6.53;john.6.50-58;xx.1;rom");
  await expect(block(page, 1).locator(".lk-note")).toHaveText("Incluye Juan 6:50–58, que ya está arriba.");
  await expect(block(page, 2)).toContainText("Ya está arriba: Juan 6:50–58.");
  await block(page, 2).getByRole("button", { name: "Mostrar de nuevo" }).click();
  await expect(block(page, 2).locator("p[data-requested]")).toHaveCount(9);
  await expect(block(page, 3)).toContainText("No reconozco «xx.1» como un libro.");
  await expect(page.locator(".lk-pass").nth(3)).toHaveAttribute("data-error", "");
});

test("phone: many passages fold into one line that opens with the chevron", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/es/biblia/leer?p=gen.1.1-3;exod.20.1-17;ps.23;ps.51.1-4;isa.53.4-6;mal.1.11;matt.5.3-12;matt.6.9-13;luke.1.46-55;john.1.1-14;john.3.16;john.6.53",
  );
  const nav = page.locator(".lk-nav");
  await expect(nav).toHaveAttribute("data-overflows", "");
  const more = page.locator(".lk-more");
  await expect(more).toBeVisible();
  const collapsed = await nav.evaluate((element) => element.getBoundingClientRect().height);
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect
    .poll(() => nav.evaluate((element) => element.getBoundingClientRect().height))
    .toBeGreaterThan(collapsed + 40);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("several passages typed in the search open this page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/biblia/juan/6");
  await page.keyboard.press("ControlOrMeta+k");
  await page.locator("[data-search-dialog] input").fill("juan 6:53; Gálatas 1");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/biblia\/leer\?p=john\.6\.53;gal\.1$/);
  await expect(page.locator(".lk-pass")).toHaveText(["Juan 6:53", "Gálatas 1"]);
});

test("your highlights and notes show inside the passages, and «Tus notas» lists the passage being read", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "doctrina-highlights",
      JSON.stringify([
        {
          id: "h1",
          translationId: "rv1909",
          book: "John",
          chapter: 6,
          verse: 53,
          from: 0,
          to: 14,
          color: "yellow",
          at: 1,
        },
        {
          id: "h2",
          translationId: "rv1909",
          book: "Gal",
          chapter: 1,
          verse: 8,
          from: 0,
          to: 10,
          color: "green",
          at: 2,
        },
      ]),
    );
    localStorage.setItem(
      "doctrina-notes",
      JSON.stringify([
        {
          id: "n1",
          scope: "unit",
          translationId: "rv1909",
          book: "John",
          chapter: 6,
          verse: 53,
          verseTo: 53,
          quote: null,
          from: null,
          to: null,
          createdAt: 1,
          updatedAt: 1,
          text: "El discurso del pan de vida.",
        },
      ]),
    );
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(main);
  await expect(block(page, 0).locator('mark[data-highlight="yellow"]')).toHaveCount(1);
  await expect(block(page, 1).locator('mark[data-highlight="green"]')).toHaveCount(1);
  await expect(block(page, 0).locator("p[data-requested] [data-note-pen]")).toHaveCount(1);
  await expect(block(page, 0).locator("[data-note-card]")).toContainText("El discurso del pan de vida.");
  await expect(page.locator("[data-reader-strip] [data-your-notes]")).toContainText("1");
  await page.locator("[data-reader-strip] [data-your-notes]").click();
  const notes = page.locator('aside[data-side-panel][aria-label="Tus notas"]');
  await expect(notes).toHaveAttribute("data-open", "true");
  await expect(notes).toContainText("El discurso del pan de vida.");
});
