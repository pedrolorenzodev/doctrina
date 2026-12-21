import { expect, test, type Page } from "@playwright/test";
import { horizontalOverflow } from "./helpers";

const adelphos = "/es/palabras/G0080";
const artos = "/es/palabras/G0740";
const sarx = "/es/palabras/G4561";

async function visit(page: Page, path: string, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
}

const sectionIds = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll("main section[id]")].map((section) => section.id));

const rulerLabels = (page: Page) =>
  page
    .getByRole("navigation", { name: "Secciones de la página" })
    .getByRole("button")
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));

test("ἀδελφός: the sections in B's order, and the edge ruler in the same order", async ({ page }) => {
  await visit(page, adelphos);
  expect(await sectionIds(page)).toEqual([
    "means",
    "readings",
    "language",
    "early",
    "where",
    "places",
    "forms",
    "fathers",
  ]);
  expect(await rulerLabels(page)).toEqual([
    "ἀδελφός",
    "Qué significa",
    "Cómo lo lee cada tradición",
    "«Hermano» en la Biblia",
    "Qué escribieron los primeros cristianos",
    "Dónde aparece",
    "Los lugares, uno por uno",
    "Sus formas",
    "En los Padres que cita Doctrina",
  ]);
});

test("a word without a debate has no debate sections; places come before forms", async ({ page }) => {
  for (const path of [artos, sarx]) {
    await visit(page, path);
    expect(await sectionIds(page)).toEqual(["means", "where", "places", "forms", "fathers"]);
    await expect(page.locator("#readings, #language, #early")).toHaveCount(0);
  }
});

test("«Qué significa» of ἀδελφός: Spanish titles, AI note, each sense's own example", async ({ page }) => {
  await visit(page, adelphos);
  const senses = page.locator("#means ol > li");
  await expect(senses).toHaveCount(4);
  const expected: [string, string][] = [
    ["Hermano de sangre", "Mateo 1:2"],
    ["El prójimo", "Mateo 7:3"],
    ["Del mismo pueblo", "Romanos 9:3"],
    ["Hermano en la fe", "1 Corintios 1:1"],
  ];
  for (const [index, [title, reference]] of expected.entries()) {
    const sense = senses.nth(index);
    await expect(sense.locator("h3")).toHaveText(`${index + 1}${title}`);
    await expect(sense.locator(".word-sense-tag")).toHaveText("Abbott-Smith");
    await expect(sense.locator("blockquote a")).toHaveText(new RegExp(reference.replace(/ /g, ".")));
  }
  await expect(page.locator("#means")).toContainText("Resúmenes en español generados por IA");
  await expect(page.locator("#means")).toContainText("Texto de los ejemplos: Reina-Valera 1909");
  const first = senses.nth(0).locator("details");
  await first.locator("summary").click();
  await expect(first).toContainText("y otros lugares (el léxico pone «al.»)");
});

test("the brothers of the Lord: 20 verses with Jn 7:10 and 20:17, every link lands on a verse", async ({ page }) => {
  await visit(page, adelphos);
  const block = page.locator(".word-debate-in-sense");
  await expect(block.locator("h4")).toHaveText("Los hermanos del Señor");
  const fold = block.locator("details");
  await expect(fold.locator("summary")).toHaveText(/Los 20 versículos que cita el léxico/);
  await fold.locator("summary").click();
  await expect(fold.getByRole("link", { name: /Juan 7:10/ })).toHaveAttribute("href", /\/es\/biblia\/juan\/7#v-10$/);
  await expect(fold.getByRole("link", { name: /Juan 20:17/ })).toHaveAttribute("href", /\/es\/biblia\/juan\/20#v-17$/);
  await expect(fold.getByRole("link", { name: /Lucas 8:19/ })).toHaveAttribute("href", /#v-19$/);
  const sense4 = page.locator("#means ol > li").nth(3).locator("> details");
  await expect(sense4.locator("summary")).toHaveText(/Los 2 lugares que cita el léxico/);
  const hrefs = await page
    .locator("main a[href*='#v-']")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs.length).toBeGreaterThan(40);
  expect(hrefs.filter((href) => !/#v-\d+$/.test(href))).toEqual([]);
});

test("a range reference in another word links to its first verse, never #v-NaN", async ({ page }) => {
  await visit(page, "/es/palabras/G0189");
  await page.locator("#means details summary").first().click();
  const hrefs = await page
    .locator("#means a[href*='#v-']")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs.length).toBeGreaterThan(0);
  expect(hrefs.filter((href) => href.includes("NaN"))).toEqual([]);
  await expect(page.locator("#means").getByRole("link", { name: /2 Timoteo 4:3–4/ })).toHaveAttribute(
    "href",
    /\/es\/biblia\/2-timoteo\/4#v-3$/,
  );
});

test("the link inside sense 4 jumps to «Cómo lo lee cada tradición»", async ({ page }) => {
  await visit(page, adelphos);
  await page.locator(".word-debate-in-sense").getByRole("link", { name: "Cómo lo lee cada tradición" }).click();
  await expect
    .poll(() => page.evaluate(() => Math.round(document.getElementById("readings")!.getBoundingClientRect().top)), {
      timeout: 3000,
    })
    .toBeLessThan(200);
});

test("the original entry: abbreviations tied to their rows by pointer, keyboard and a second tap", async ({ page }) => {
  await visit(page, adelphos);
  const toggle = page.getByRole("button", { name: "Ver la entrada original, en inglés" });
  await toggle.click();
  const entry = page.locator("#original-entry");
  await expect(entry).toBeVisible();
  await expect(page.getByRole("button", { name: "Ocultar la entrada original" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  const rows = entry.locator("[data-abbreviation-row]");
  await expect(rows).toHaveCount(18);
  await expect(rows.first().locator("dt")).toHaveText("ἀ- copul.");
  await expect(rows.first()).toContainText("no está en la lista del léxico");
  const hort = entry.locator(".word-abbreviation", { hasText: "Hort, Ja., 102f." });
  const hortRow = rows.filter({ hasText: "F. J. A. Hort" });
  await hort.hover();
  await expect(hortRow).toHaveAttribute("data-lit", "");
  await expect(hort).toHaveCSS("background-color", /rgb/);
  await page.mouse.move(2, 2);
  await expect(hortRow).not.toHaveAttribute("data-lit", "");
  await hort.click();
  await expect(hortRow).toHaveAttribute("data-on", "");
  await expect(hort).toHaveAttribute("data-on", "");
  await hort.click();
  await expect(hortRow).not.toHaveAttribute("data-on", "");
  const lxx = entry.locator(".word-abbreviation", { hasText: /^LXX$/ });
  await entry.locator(".word-abbreviation", { hasText: /^in cl\.$/ }).focus();
  await page.keyboard.press("Tab");
  await expect(lxx).toBeFocused();
  await expect(rows.filter({ hasText: "La Septuaginta" })).toHaveAttribute("data-lit", "");
  await page.keyboard.press("Enter");
  await expect(rows.filter({ hasText: "La Septuaginta" })).toHaveAttribute("data-on", "");
  const als = entry.locator(".word-abbreviation", { hasText: /^al\.$/ });
  expect(await als.count()).toBeGreaterThan(1);
  await als.first().hover();
  for (const index of [0, 1]) await expect(als.nth(index)).toHaveAttribute("data-lit", "");
});

test("a tap on an abbreviation marks it without a hover, and its row comes into view", async ({ page }) => {
  await visit(page, adelphos, 390, 844);
  await page.getByRole("button", { name: "Ver la entrada original, en inglés" }).click();
  const cremer = page.locator(".word-abbreviation", { hasText: "Cremer, 66." });
  await cremer.scrollIntoViewIfNeeded();
  const box = (await cremer.boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const row = page.locator("[data-abbreviation-row]", { hasText: "H. Cremer" });
  await expect(row).toHaveAttribute("data-on", "");
  await expect(row).not.toHaveAttribute("data-lit", "");
  await expect.poll(() => row.evaluate((element) => element.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
});

test("the original entry folds with height and rise, and closes after its content fades", async ({ page }) => {
  await visit(page, adelphos);
  const toggle = page.getByRole("button", { name: "Ver la entrada original, en inglés" });
  const opening = await page.evaluate(async () => {
    const button = [...document.querySelectorAll("button")].find((element) =>
      element.textContent?.includes("Ver la entrada original"),
    )!;
    button.click();
    const box = document.getElementById("original-entry")!;
    const heights: number[] = [];
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        heights.push(box.getBoundingClientRect().height);
        if (performance.now() - start < 460) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return { heights, animations: box.getAnimations().length };
  });
  expect(opening.heights[0]).toBeLessThan(opening.heights.at(-1)! / 2);
  for (let index = 1; index < opening.heights.length; index += 1)
    expect(opening.heights[index]!).toBeGreaterThanOrEqual(opening.heights[index - 1]! - 0.5);
  await expect(page.getByRole("button", { name: "Ocultar la entrada original" })).toBeVisible();
  await page.getByRole("button", { name: "Ocultar la entrada original" }).click();
  await page.waitForTimeout(120);
  const midway = await page.evaluate(() => {
    const box = document.getElementById("original-entry")!;
    return { hidden: box.hidden, opacity: Number(getComputedStyle(box.firstElementChild!).opacity) };
  });
  expect(midway.hidden).toBe(false);
  expect(midway.opacity).toBeLessThan(1);
  await expect(page.locator("#original-entry")).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("with reduced motion the entry opens and closes at once", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(adelphos);
  await page.getByRole("button", { name: "Ver la entrada original, en inglés" }).click();
  expect(await page.evaluate(() => document.getElementById("original-entry")!.getAnimations().length)).toBe(0);
  await expect(page.locator("#original-entry")).toBeVisible();
  await page.getByRole("button", { name: "Ocultar la entrada original" }).click();
  await expect(page.locator("#original-entry")).toBeHidden();
  await context.close();
});

test("«Cómo lo lee cada tradición»: three readings, five traditions in their own words, the lexicon's opinion", async ({
  page,
}) => {
  await visit(page, adelphos);
  const section = page.locator("#readings");
  await expect(section.locator(".word-readings li")).toHaveCount(3);
  await expect(section.locator(".word-readings li").nth(2)).toContainText("Lightfoot la llama jeronimiana");
  const names = await section.locator(".word-tradition-name").allTextContents();
  expect(names).toEqual(["Católica", "Ortodoxa", "Luterana", "Reformada"]);
  await expect(section).toContainText("Catecismo de la Iglesia Católica, 500");
  await expect(section.getByRole("link", { name: "Leer en vatican.va" })).toHaveAttribute("target", "_blank");
  await expect(section.locator(".word-traditions section").first()).not.toContainText("asistida por IA");
  await expect(section.locator(".word-traditions section").nth(1)).toContainText(
    "Traducción de Doctrina asistida por IA",
  );
  await expect(section.locator(".word-silent")).toContainText("La tradición bautista no lo trata oficialmente");
  await expect(section.locator(".word-author")).toContainText("Un autor bautista, no un texto oficial:");
  await expect(section.locator(".word-lexicon-opinion")).toContainText("Lo que opina el léxico");
  await expect(section.locator(".word-lexicon-opinion")).toContainText("Es la opinión del léxico.");
});

test("«Hermano» en la Biblia: the counts come from the data and each use opens its word", async ({ page }) => {
  await visit(page, adelphos);
  const section = page.locator("#language");
  await expect(section).toContainText("las 630 veces que aparece");
  const bars = section.locator(".word-bars > a");
  await expect(bars).toHaveCount(3);
  await expect(bars.nth(1)).toHaveAttribute("data-key", "");
  await expect(bars.nth(1)).toHaveAttribute("href", "/es/palabras/H0251H");
  await expect(bars.nth(1)).toContainText("134");
  await expect(bars.nth(1)).toContainText("en 128 versículos");
  await expect(section).toContainText("Tres de los 128 versículos");
  await expect(section.locator(".word-verse-list li")).toHaveCount(3);
  await expect(section.locator(".word-verse-list li").first()).toContainText("hijo de su hermano");
  await expect(section).toContainText("La Reina-Valera 1909 traduce esa palabra");
  await expect(section).not.toContainText("Navarra");
  const words = section.locator(".word-related li");
  await expect(words).toHaveCount(3);
  await expect(words.first()).toContainText("1 vez");
  await expect(words.nth(1)).toContainText("11 veces");
  await expect(words.first().getByRole("link")).toHaveAttribute("href", /\/es\/biblia\/colosenses\/4#v-10$/);
});

test("«Qué escribieron los primeros cristianos»: in date order, apart from the traditions", async ({ page }) => {
  await visit(page, adelphos);
  const rows = page.locator("#early .word-early > li");
  await expect(rows).toHaveCount(5);
  const names = await rows
    .locator(".word-early-name")
    .evaluateAll((spans) => spans.map((span) => span.firstChild?.textContent ?? ""));
  expect(names).toEqual(["Hegesipo", "Tertuliano", "Orígenes", "Eusebio de Cesarea", "Jerónimo"]);
  await expect(page.locator("#early")).toContainText("Ninguno de estos textos pertenece a una tradición de hoy");
  await expect(rows.first()).toContainText("Traducción inglesa: A. C. McGiffert, 1890.");
});

test("the arrival line grows only when the source verse is one of the debated ones", async ({ page }) => {
  await visit(page, `${adelphos}?from=Matt.13.55`);
  const line = page.locator("main p", { hasText: "Viniste desde" });
  await expect(line).toContainText("Ahí la palabra nombra a los «hermanos del Señor»");
  await line.getByRole("link", { name: "cómo lo lee cada tradición" }).click();
  await expect
    .poll(() => page.evaluate(() => Math.round(document.getElementById("readings")!.getBoundingClientRect().top)), {
      timeout: 3000,
    })
    .toBeLessThan(200);
  await visit(page, `${adelphos}?from=Matt.1.2`);
  await expect(page.locator("main p", { hasText: "Viniste desde" })).not.toContainText("hermanos del Señor");
});

test("ἄρτος: five senses split by the study, a chosen example said so, Luke 14:1 read", async ({ page }) => {
  await visit(page, artos);
  const senses = page.locator("#means ol > li");
  await expect(senses).toHaveCount(5);
  await expect(senses.nth(1)).toContainText("Ejemplo elegido por Doctrina: el léxico no cita un lugar para este uso.");
  await expect(senses.nth(1).locator("details")).toHaveCount(0);
  await expect(senses.nth(4).locator("blockquote a")).toHaveText(/Lucas.14:1/);
  await page.getByRole("button", { name: "Ver la entrada original, en inglés" }).click();
  await expect(page.locator("#original-entry")).toContainText("Luk.14:1");
  await expect(page.locator("#original-entry")).not.toContainText("Lu 14:1");
  await expect(page.locator("[data-abbreviation-row]")).toHaveCount(9);
});

test("English: the same order and the sources in their own English words", async ({ page }) => {
  await visit(page, "/en/words/G0080?from=Matt.13.55");
  expect(await sectionIds(page)).toEqual([
    "means",
    "readings",
    "language",
    "early",
    "where",
    "places",
    "forms",
    "fathers",
  ]);
  await expect(page.locator("#means ol > li").first().locator("h3")).toHaveText("1Brother by birth");
  await expect(page.locator("#readings h2")).toHaveText("How each tradition reads it");
  await expect(page.locator("#readings")).toContainText("Helvidius displayed excessive ignorance");
  await expect(page.locator("#readings")).not.toContainText("asistida por IA");
  await expect(page.locator("main p", { hasText: "You came from" })).toContainText("brothers of the Lord");
  await expect(page.locator("#language")).toContainText("Berean Standard Bible");
});

for (const width of [360, 390, 768, 1024, 1440, 1728])
  test(`no horizontal overflow at ${width}, light and dark`, async ({ page }) => {
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      for (const path of [`${adelphos}?from=Matt.13.55`, artos]) {
        await visit(page, path, width, 900);
        await page.getByRole("button", { name: "Ver la entrada original, en inglés" }).click();
        expect(await horizontalOverflow(page)).toBe(0);
      }
    }
  });
