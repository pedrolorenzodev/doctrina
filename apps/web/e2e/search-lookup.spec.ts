import { expect, test, type Page } from "@playwright/test";

const dialog = (page: Page) => page.locator("[data-search-dialog]");
const field = (page: Page) => dialog(page).locator("input[role=combobox]");
const chips = (page: Page) => dialog(page).locator(".lk-chip:not([data-leaving])");

async function openSearch(page: Page, path = "/es/biblia/juan/6") {
  await page.goto(path);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(field(page)).toBeFocused();
}

async function chipTexts(page: Page) {
  return chips(page).evaluateAll((elements) =>
    elements.map((element) => ({
      text: (element.querySelector(".lk-text")?.textContent ?? element.textContent ?? "").replace(/\u00a0/g, " "),
      muted: (element.querySelector(".lk-muted")?.textContent ?? "").replace(/\u00a0/g, " "),
      state: element.getAttribute("data-state"),
      committed: element.hasAttribute("data-committed"),
    })),
  );
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.clear());
});

test("a single verse offers to open it in the reader, first and selected", async ({ page }) => {
  await openSearch(page);
  await field(page).fill("Mateo 16:18");
  const first = dialog(page).locator("[role=option]").first();
  await expect(first).toHaveAttribute("data-id", "lookup-open");
  await expect(first).toHaveAttribute("data-selected", "");
  await expect(first).toContainText("Abrir Mateo 16:18 en el lector");
  await expect(first).toContainText("Reina-Valera 1909");
  await expect(dialog(page).locator("[data-id=lookup-verse]")).toContainText("Ver el versículo");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/biblia\/mateo\/16#v-18$/);
  await expect(page.locator("#v-18")).toHaveAttribute("data-marked", "");
});

test("an English query opens the World English Bible and stays on the Spanish site", async ({ page }) => {
  await openSearch(page);
  await field(page).fill("Matthew 16:18");
  await expect(dialog(page).locator("[data-id=lookup-open]")).toContainText("Open Matthew 16:18 in the reader");
  await expect(dialog(page).locator("[data-id=lookup-open]")).toContainText("World English Bible");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/biblia\/mateo\/16#v-18$/);
  expect(await page.evaluate(() => localStorage.getItem("doctrina-translation"))).toBe("web-c");
});

test("a range opens the reader with the whole range marked", async ({ page }) => {
  await openSearch(page);
  await field(page).fill("juan 6:26-29");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#v-26-29$/);
  await expect(page.locator("#v-29")).toHaveAttribute("data-marked", "");
});

test("several passages become chips, the bare number inherits the context", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("juan 6:50; 53");
  await expect
    .poll(() => chipTexts(page))
    .toEqual([
      { text: "Juan 6:50", muted: "", state: "complete", committed: false },
      { text: "Juan 6:53", muted: "Juan 6:", state: "complete", committed: false },
    ]);
  await expect(dialog(page).locator("[data-id=lookup-open]")).toContainText("Leer 2 pasajes juntos");
  await expect(dialog(page).locator("[role=status]").first()).toContainText("2 pasajes en Reina-Valera 1909");
});

test("a dead end is an error at once, with the closest fix", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("1 corintios 17");
  await expect
    .poll(() => chipTexts(page))
    .toEqual([{ text: "1 corintios 17", muted: "", state: "bad", committed: true }]);
  const problem = dialog(page).locator("[data-id=problem-0]");
  await expect(problem).toContainText("1 Corintios tiene 16 capítulos.");
  await problem.getByRole("button", { name: "1 Corintios 16" }).click();
  await expect(field(page)).toHaveValue("1 Corintios 16");
  await expect(field(page)).toBeFocused();
});

test("a part that can still become valid is not an error until it closes", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("Juan 6:");
  await expect.poll(() => chipTexts(page)).toEqual([{ text: "Juan 6:", muted: "", state: "bad", committed: false }]);
  await page.keyboard.press("Enter");
  await expect.poll(() => chipTexts(page)).toEqual([{ text: "Juan 6:", muted: "", state: "bad", committed: true }]);
  await field(page).pressSequentially("5");
  await expect
    .poll(() => chipTexts(page))
    .toEqual([{ text: "Juan 6:5", muted: "", state: "complete", committed: false }]);
});

test("Tab and the right arrow accept the grey book name", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("gál");
  await expect(dialog(page).locator(".lk-ghost b")).toHaveText("atas");
  await page.keyboard.press("Tab");
  await expect(field(page)).toHaveValue("gálatas");
  await expect(field(page)).toBeFocused();
  await field(page).fill("");
  await field(page).pressSequentially("roma");
  await page.keyboard.press("ArrowRight");
  await expect(field(page)).toHaveValue("romanos");
  await expect(dialog(page).locator("[data-hint=tab]")).toBeDisabled();
});

test("removing a chip keeps the context of the next one", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("Juan 6:50; 53; Gálatas 1");
  await expect(chips(page)).toHaveCount(3);
  await chips(page).first().getByRole("button", { name: "Quitar Juan 6:50" }).click();
  await expect(field(page)).toHaveValue("Juan 6:53; Gálatas 1");
  await expect(field(page)).toBeFocused();
});

test("ordinary words search as before, with no chips", async ({ page }) => {
  await openSearch(page);
  await field(page).pressSequentially("eucaristía");
  await expect(dialog(page).locator("[data-id=lookup-open]")).toHaveCount(0);
  await expect(chips(page)).toHaveCount(0);
  await expect(dialog(page).locator(".lookup-block")).toHaveAttribute("data-empty", "");
  await expect(dialog(page).locator("[role=option]").first()).toBeVisible();
});

test("a lookup is remembered and previewed as chips; Tab edits it", async ({ page }) => {
  await openSearch(page);
  await field(page).fill("Salmo 23");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/biblia\/salmo\/23$/);
  await page.keyboard.press("ControlOrMeta+k");
  const recent = dialog(page).locator("[data-id='recent-lookup-Salmo 23']");
  await expect(recent).toContainText("1 pasaje");
  await recent.hover();
  await expect
    .poll(() => chipTexts(page))
    .toEqual([{ text: "Salmo 23", muted: "", state: "complete", committed: false }]);
  await expect(dialog(page).locator("[data-hint=tab]")).toHaveText("Tab edita");
  await page.keyboard.press("Tab");
  await expect(field(page)).toHaveValue("Salmo 23");
});

test("seven passages fold into five chips and a counter", async ({ page }) => {
  await openSearch(page);
  await field(page).fill("Juan 1; 2; 3; 4; 5; 6; 7");
  await expect(chips(page)).toHaveCount(6);
  await expect(chips(page).last()).toHaveText("+2 más");
  await chips(page).last().click();
  await expect(chips(page)).toHaveCount(8);
  await expect(chips(page).last()).toHaveText("Ver menos");
});

test("the chip block grows smoothly and never shrinks under long results", async ({ page }) => {
  await openSearch(page);
  const heights = await page.evaluate(async () => {
    const input = document.querySelector<HTMLInputElement>("[data-search-dialog] input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, "jua");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const block = document.querySelector<HTMLElement>(".lookup-block")!;
    const samples: number[] = [];
    await new Promise<void>((done) => {
      const start = performance.now();
      const tick = () => {
        samples.push(block.getBoundingClientRect().height);
        if (performance.now() - start < 420) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    return samples;
  });
  for (let index = 1; index < heights.length; index += 1)
    expect(heights[index]).toBeGreaterThanOrEqual(heights[index - 1]! - 0.5);
  expect(heights[heights.length - 1]).toBeGreaterThan(40);
  expect(heights.some((height) => height > 1 && height < heights[heights.length - 1]! - 1)).toBe(true);
});

test("phone: no horizontal overflow and touch labels", async ({ page, browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  await phone.goto("/es/biblia/juan/6");
  await phone.locator("[aria-label='Buscar'], button:has-text('Buscar')").first().click();
  await expect(field(phone)).toBeVisible();
  await field(phone).fill("juan 6:53; Gálatas 1; Malaquías 1:11");
  await expect(chips(phone)).toHaveCount(3);
  await expect(dialog(phone).locator("[data-hint=open]")).toHaveText("Abrir");
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
  void page;
});
