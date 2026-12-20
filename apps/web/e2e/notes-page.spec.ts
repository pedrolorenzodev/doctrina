import { expect, test, type Page } from "@playwright/test";
import { hasFathers, horizontalOverflow } from "./helpers";

const route = "/es/mis-notas";
const list = "[data-notes-list]";
const noteItem = (id: string) => `[data-note-item="${id}"]`;
const highlightItem = (id: string) => `[data-highlight-item="${id}"]`;
const field = (id: string) => `${noteItem(id)} textarea[aria-label="Editar nota"]`;
const chips = 'main [role=group][aria-label="Carpetas"]';
const undoBar = "[role=status][data-open=true]";
const day = (d: number, m = 9) => Date.UTC(2026, m, d, 12);

const folders = [
  { id: "f-pan", name: "Pan de vida", createdAt: day(1) },
  { id: "f-mel", name: "Melquisedec", createdAt: day(2) },
];

const note = (fields: Record<string, unknown>) => ({
  scope: "unit",
  translationId: "rv1909",
  from: null,
  to: null,
  quote: null,
  ...fields,
});

const notes = [
  note({
    id: "n-gen",
    scope: "words",
    book: "Gen",
    chapter: 14,
    verse: 18,
    verseTo: 18,
    from: 36,
    to: 51,
    quote: "sacó pan y vino",
    text: "Primera vez que aparece.\n\n\nSacerdote    y rey.",
    createdAt: day(3),
    updatedAt: day(3),
    folderIds: ["f-mel"],
  }),
  note({
    id: "n-exod",
    book: "Exod",
    chapter: 12,
    verse: 8,
    verseTo: 8,
    text: "Sin carpeta.",
    createdAt: day(4),
    updatedAt: day(4),
  }),
  note({
    id: "n-matt",
    translationId: "kjv",
    book: "Matt",
    chapter: 26,
    verse: 28,
    verseTo: 28,
    text: "Nuevo pacto.",
    createdAt: day(11),
    updatedAt: day(11),
    folderIds: ["f-pan", "unknown-folder"],
  }),
  note({
    id: "n-john35",
    book: "John",
    chapter: 6,
    verse: 35,
    verseTo: 35,
    text: "Yo soy el pan.",
    createdAt: day(18),
    updatedAt: day(18),
    folderIds: ["f-pan"],
  }),
  note({
    id: "n-range",
    book: "John",
    chapter: 6,
    verse: 53,
    verseTo: 54,
    text: "Dos versículos.",
    createdAt: day(19),
    updatedAt: day(20),
  }),
  note({
    id: "n-src",
    scope: "source",
    book: "John",
    chapter: 6,
    verse: null,
    verseTo: null,
    text: "Todo el capítulo.",
    createdAt: day(5),
    updatedAt: day(5),
  }),
  note({
    id: "n-father",
    translationId: "1-clement",
    book: "1-clement",
    chapter: 1,
    verse: 2,
    verseTo: 2,
    text: "La sedición de Corinto.",
    createdAt: day(6),
    updatedAt: day(6),
  }),
];

const hl = (
  id: string,
  book: string,
  chapter: number,
  verse: number,
  from: number,
  to: number,
  color: string,
  at: number,
  translationId = "rv1909",
) => ({
  id,
  translationId,
  book,
  chapter,
  verse,
  from,
  to,
  color,
  at,
});

const highlights = [
  hl("h01", "Gen", 14, 18, 36, 51, "yellow", day(3)),
  hl("h02", "Gen", 14, 18, 65, 88, "green", day(3)),
  hl("h32", "John", 6, 56, 39, 66, "yellow", day(27)),
  hl("h110", "John", 6, 56, 0, 20, "green", day(26)),
  hl("h111", "John", 6, 56, 23, 37, "sky", day(26)),
  hl("h112", "John", 6, 32, 84, 125, "green", day(17)),
  hl("h113", "John", 6, 33, 7, 54, "green", day(17)),
  hl("h114", "Luke", 22, 19, 115, 142, "green", day(14)),
];

type Seed = { notes?: unknown[]; highlights?: unknown[]; folders?: unknown[]; theme?: string };

async function seed(page: Page, data: Seed = { notes, highlights, folders }) {
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("doctrina-notes", JSON.stringify(value.notes ?? []));
    localStorage.setItem("doctrina-highlights", JSON.stringify(value.highlights ?? []));
    localStorage.setItem("doctrina-folders", JSON.stringify(value.folders ?? []));
    if (value.theme) localStorage.setItem("doctrina-theme", value.theme);
  }, data);
}

const stored = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "[]") as Record<string, unknown>[], key);

async function openPage(page: Page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(route);
  await expect(page.locator(list)).toBeVisible();
}

test.describe("notes page", () => {
  let errors: string[] = [];

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test("first visit shows the empty state from the first frame and opens John 6", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { seen: string[] }).seen = seen;
      const tick = () => {
        const empty = document.querySelector("[data-notes-empty]");
        if (empty) seen.push(empty.checkVisibility({ visibilityProperty: true }) ? "empty" : "hidden");
        if (document.querySelector("[data-notes-list]")) seen.push("list");
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto(route);
    await expect(page.locator("[data-notes-empty]")).toContainText("Todavía no guardaste nada.");
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((state) => state === "empty")).toBe(true);
    await expect(page.locator('li[data-id="reference/my-notes"] a')).toHaveText("Mis notas");
    await page.getByRole("link", { name: "Abrir Juan 6" }).click();
    await expect(page).toHaveURL(/\/es\/biblia\/juan\/6$/);
  });

  test("with saved notes the empty state never paints, and the tree counts the notes", async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { seen: string[] }).seen = seen;
      const tick = () => {
        const empty = document.querySelector("[data-notes-empty]");
        if (empty?.checkVisibility({ visibilityProperty: true })) seen.push("empty");
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto(route);
    await expect(page.locator(list)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
    await expect(page.locator('li[data-id="reference/my-notes"] a')).toHaveText(`Mis notas${notes.length}`);
    await expect(page.locator('main nav[aria-label="Ruta"]')).toContainText("Consulta");
    await expect(page.locator("main h1")).toHaveText("Mis notas y subrayados");
    await expect(page.locator('a[href="/en/my-notes"]')).toHaveCount(1);
  });

  test("items: books in order, Fathers after, the note's verse with its marks and the writer's whitespace", async ({
    page,
  }) => {
    await seed(page);
    await openPage(page);
    const groups = await page.locator(`${list} > li[data-group]`).allTextContents();
    expect(groups.slice(0, 4)).toEqual(["Génesis", "Éxodo", "Mateo", "Lucas"]);
    if (hasFathers) await expect(page.locator(`${list} > li[data-group]`).last()).toHaveText("1 Clemente");
    const gen = page.locator(noteItem("n-gen"));
    await expect(gen).toContainText("Génesis 14:18");
    await expect(gen).toContainText("RV1909");
    await expect(gen).toContainText("3 oct 2026");
    await expect(gen.locator("mark")).toHaveCount(2);
    await expect(gen.locator('mark[data-color="yellow"]')).toHaveText("sacó pan y vino");
    await expect(page.locator(field("n-gen"))).toHaveValue("Primera vez que aparece.\n\n\nSacerdote    y rey.");
    const lines = await page
      .locator(`${noteItem("n-gen")} [data-note-box]`)
      .evaluate((box) => box.getBoundingClientRect().height);
    expect(lines).toBeGreaterThan(27.9 * 4);
    await expect(gen.getByRole("button", { name: "Melquisedec" })).toBeVisible();
    await expect(page.locator(noteItem("n-matt"))).toContainText("KJV");
    await expect(page.locator(noteItem("n-matt")).getByRole("button", { name: "Pan de vida" })).toHaveCount(1);
    await expect(page.locator(noteItem("n-range"))).toContainText("Juan 6:53-54");
    await expect(page.locator(`${noteItem("n-range")} .align-super`)).toHaveText(["53", "54"]);
    await expect(page.locator(noteItem("n-src"))).toContainText("Juan 6");
    await expect(page.locator(`${noteItem("n-src")} .note-pair`)).toHaveCount(0);
    await expect(page.locator(highlightItem("h01"))).toHaveCount(0);
    const cross = page.locator(highlightItem("h112"));
    await expect(cross).toContainText("Juan 6:32-33");
    await expect(cross.locator(".align-super")).toHaveText(["32", "33"]);
    const three = page.locator('[data-highlight-item] [role=img][aria-label="Colores: verde, celeste, amarillo"]');
    await expect(three).toHaveCount(1);
    await expect(three.locator("i")).toHaveCount(3);
    await expect(page.locator(list)).not.toContainText("Verde:");
    if (hasFathers) {
      const father = page.locator(noteItem("n-father"));
      await expect(father).toContainText("1 Clemente 1");
      await expect(father.locator(".note-pair > p")).not.toBeEmpty();
    }
  });

  test("tabs, colours, folders, search, sort and the status line", async ({ page }) => {
    await seed(page);
    await openPage(page);
    const tabs = page.locator('main [role=group][aria-label="Qué ver"]');
    await expect(tabs.getByRole("button")).toHaveText([
      `Todo${notes.length + highlights.length}`,
      `Notas${notes.length}`,
      `Subrayados${highlights.length}`,
    ]);
    await tabs.getByRole("button", { name: /Notas/ }).click();
    await expect(page.locator("[data-highlight-item]")).toHaveCount(0);
    await tabs.getByRole("button", { name: /Subrayados/ }).click();
    await expect(page.locator("[data-note-item]")).toHaveCount(0);
    await expect(page.locator(highlightItem("h01"))).toHaveCount(1);
    await tabs.getByRole("button", { name: /Todo/ }).click();

    await page.getByRole("button", { name: "Solo celeste" }).click();
    await expect(page.getByRole("button", { name: "Solo celeste" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-highlight-item]")).toHaveCount(1);
    await expect(page.locator("main p[role=status]")).toHaveText(
      `${notes.length + 1} de ${notes.length + highlights.length} elementos`,
    );
    const genMarks = page.locator(`${noteItem("n-gen")} mark`);
    await expect(genMarks.first()).toHaveCSS("opacity", "0.45");
    await page.getByRole("button", { name: "Solo amarillo" }).click();
    await expect(page.locator(`${noteItem("n-gen")} mark[data-color="yellow"]`)).toHaveCSS("opacity", "1");
    expect(
      await page
        .locator(`${noteItem("n-gen")} mark[data-color="yellow"]`)
        .evaluate((mark) => getComputedStyle(mark).boxShadow),
    ).toContain("2px");
    await page.getByRole("button", { name: "Solo amarillo" }).click();
    await page.getByRole("button", { name: "Solo celeste" }).click();

    await page
      .locator(chips)
      .getByRole("button", { name: /^Pan de vida/ })
      .click();
    await expect(page.locator("[data-note-item]")).toHaveCount(2);
    await expect(page.locator("[data-highlight-item]")).toHaveCount(0);
    await page
      .locator(chips)
      .getByRole("button", { name: /^Sin carpeta/ })
      .click();
    await expect(page.locator(chips).getByRole("button", { name: /^Sin carpeta/ })).toContainText("4");
    await expect(page.locator("[data-note-item]")).toHaveCount(4);
    await page
      .locator(chips)
      .getByRole("button", { name: /^Todas/ })
      .click();
    await page.locator(noteItem("n-gen")).getByRole("button", { name: "Melquisedec" }).click();
    await expect(page.locator(chips).getByRole("button", { name: /^Melquisedec/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page).toHaveURL(/mis-notas$/);
    await page
      .locator(chips)
      .getByRole("button", { name: /^Todas/ })
      .click();

    await page.keyboard.press("/");
    await expect(page.getByRole("textbox", { name: "Buscar en tus notas y subrayados" })).toBeFocused();
    await page.keyboard.type("pacto");
    await expect(page.locator("[data-note-item]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("textbox", { name: "Buscar en tus notas y subrayados" })).toHaveValue("");
    await page.keyboard.type("zzzz");
    await expect(page.locator(list)).toContainText("Ninguna nota dice «zzzz».");
    await page.getByRole("button", { name: "Quitar filtros" }).click();
    await expect(page.locator("[data-note-item]")).toHaveCount(notes.length);

    await page.locator("main [data-pick-sort]").click();
    await expect(page.locator("main [data-pick-sort]")).toHaveText("Ordenar Recientes");
    const first = page.locator(`${list} > li:not([data-group])`).first();
    await expect(first).toHaveAttribute("data-id", "h110");
  });

  test("the checklist adds a note to several folders, removes it, creates a folder, and closes with Escape", async ({
    page,
  }) => {
    await seed(page);
    await openPage(page);
    const exod = page.locator(noteItem("n-exod"));
    const add = exod.getByRole("button", { name: /Agregar a carpeta/ });
    await add.scrollIntoViewIfNeeded();
    const timings = await add.evaluate(
      (button) =>
        new Promise<{ menu: number[]; options: number[] }>((resolve) => {
          (button as HTMLButtonElement).click();
          requestAnimationFrame(() => {
            const box = document.querySelector('[data-folder-menu="checklist"]')!;
            const timing = (animation: Animation) => (animation.effect as KeyframeEffect).getTiming();
            resolve({
              menu: box.getAnimations().map((animation) => Number(timing(animation).duration)),
              options: [...box.querySelectorAll("[data-pick]")].map((option) =>
                Number(
                  timing(option.getAnimations().find((animation) => !(animation instanceof CSSTransition))!).delay,
                ),
              ),
            });
          });
        }),
    );
    expect(timings.menu).toEqual([200]);
    expect(timings.options).toEqual([40, 60]);
    const menu = page.locator('[data-folder-menu="checklist"]');
    await expect(menu).toBeVisible();
    await expect(menu).toContainText("Guardar en carpetas");
    await expect(menu.getByRole("menuitemcheckbox").first()).toBeFocused();
    await menu.getByRole("menuitemcheckbox", { name: "Pan de vida" }).click();
    await menu.getByRole("menuitemcheckbox", { name: "Melquisedec" }).click();
    await expect(menu.getByRole("menuitemcheckbox", { name: "Melquisedec" })).toHaveAttribute("aria-checked", "true");
    await expect(exod.getByRole("button", { name: "Pan de vida" })).toBeVisible();
    await expect(exod.getByRole("button", { name: "Melquisedec" })).toBeVisible();
    expect((await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-exod")?.folderIds).toEqual([
      "f-pan",
      "f-mel",
    ]);
    await menu.getByRole("menuitemcheckbox", { name: "Pan de vida" }).click();
    await expect(exod.getByRole("button", { name: "Pan de vida" })).toHaveCount(0);
    await expect(menu.getByRole("button", { name: "Crear" })).toBeDisabled();
    await menu.getByRole("textbox", { name: "Nombre de la carpeta nueva" }).fill("Pascua");
    await menu.getByRole("button", { name: "Crear" }).click();
    await expect(exod.getByRole("button", { name: "Pascua" })).toBeVisible();
    await expect(page.locator(chips).getByRole("button", { name: /^Pascua/ })).toContainText("1");
    expect((await stored(page, "doctrina-folders")).map((folder) => folder.name)).toEqual([
      "Pan de vida",
      "Melquisedec",
      "Pascua",
    ]);
    await expect(menu.getByRole("textbox", { name: "Nombre de la carpeta nueva" })).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(add).toBeFocused();
    await add.click();
    await expect(menu).toBeVisible();
    await page.locator("main h1").click();
    await expect(menu).toHaveCount(0);
    await expect(page).toHaveURL(/mis-notas$/);
  });

  test("«Nueva» creates a folder and shows it", async ({ page }) => {
    await seed(page);
    await openPage(page);
    await page.locator(chips).getByRole("button", { name: "Nueva carpeta" }).click();
    const menu = page.locator('[data-folder-menu="radio"]');
    await menu.getByRole("textbox", { name: "Nombre de la carpeta nueva" }).fill("Vacía");
    await page.keyboard.press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(page.locator(chips).getByRole("button", { name: /^Vacía/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(list)).toContainText("Ninguna nota coincide con estos filtros.");
    await page.locator(chips).getByRole("button", { name: "Nueva carpeta" }).click();
    await menu.getByRole("menuitemradio", { name: "Melquisedec" }).click();
    await expect(page.locator(chips).getByRole("button", { name: /^Melquisedec/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("«Editar» edits in place without moving anything, grows smoothly, saves by itself and keeps the text", async ({
    page,
  }) => {
    await seed(page);
    await openPage(page);
    const item = page.locator(noteItem("n-john35"));
    await item.scrollIntoViewIfNeeded();
    const before = await item.evaluate((element) => JSON.stringify(element.getBoundingClientRect()));
    const nextBefore = await page
      .locator(noteItem("n-range"))
      .evaluate((element) => element.getBoundingClientRect().top);
    await item.getByRole("button", { name: "Editar", exact: true }).click();
    const box = page.locator(field("n-john35"));
    await expect(box).toBeFocused();
    expect(await box.evaluate((element: HTMLTextAreaElement) => element.selectionStart)).toBe("Yo soy el pan.".length);
    expect(await item.evaluate((element) => JSON.stringify(element.getBoundingClientRect()))).toBe(before);
    expect(await page.locator(noteItem("n-range")).evaluate((element) => element.getBoundingClientRect().top)).toBe(
      nextBefore,
    );

    const heights = page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const box = document.querySelector('[data-note-item="n-john35"] [data-note-box]')!;
          const frames: number[] = [];
          const start = performance.now();
          const tick = () => {
            frames.push(box.getBoundingClientRect().height);
            if (performance.now() - start < 600) requestAnimationFrame(tick);
            else resolve(frames);
          };
          requestAnimationFrame(tick);
        }),
    );
    await page.keyboard.press("Enter");
    await page.keyboard.type("De vida.");
    const frames = await heights;
    const grown = frames[frames.length - 1]!;
    expect(grown - frames[0]!).toBeGreaterThan(20);
    for (let index = 1; index < frames.length; index += 1)
      expect(frames[index]!).toBeGreaterThanOrEqual(frames[index - 1]! - 0.01);
    expect(frames.filter((height) => height > frames[0]! + 1 && height < grown - 1).length).toBeGreaterThan(2);

    await expect
      .poll(async () => (await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-john35")?.text)
      .toBe("Yo soy el pan.\nDe vida.");
    expect(
      Number((await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-john35")?.updatedAt),
    ).toBeGreaterThan(day(18));
    await page.keyboard.press("Escape");
    await expect(box).not.toBeFocused();
    await expect(box).toHaveValue("Yo soy el pan.\nDe vida.");
    await expect(page).toHaveURL(/mis-notas$/);

    await page.locator(`${noteItem("n-john35")} [data-note-box]`).click();
    await expect(box).toBeFocused();
    await expect(page).toHaveURL(/mis-notas$/);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Otra.");
    await page.keyboard.press("Tab");
    expect((await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-john35")?.text).toBe("Otra.");

    await page.reload();
    await expect(page.locator(field("n-john35"))).toHaveValue("Otra.");
  });

  test("an emptied note is deleted on leaving the field and «Deshacer» brings it back", async ({ page }) => {
    await seed(page);
    await openPage(page);
    const box = page.locator(field("n-exod"));
    await box.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(500);
    expect((await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-exod")?.text).toBe("Sin carpeta.");
    await page.keyboard.press("Escape");
    await expect(page.locator(noteItem("n-exod"))).toHaveCount(0);
    await expect(page.locator(undoBar)).toContainText("Nota borrada.");
    expect((await stored(page, "doctrina-notes")).some((entry) => entry.id === "n-exod")).toBe(false);
    await page.locator(undoBar).getByRole("button", { name: "Deshacer" }).click();
    await expect(page.locator(noteItem("n-exod"))).toHaveCount(1);
    await expect(page.locator(field("n-exod"))).toHaveValue("Sin carpeta.");
  });

  test("opening an item goes to the reader at that verse, in its translation, and marks it", async ({ page }) => {
    await seed(page);
    await openPage(page);
    await page
      .locator(noteItem("n-matt"))
      .getByRole("button", { name: "Abrir Mateo 26:28 en el lector" })
      .click({ position: { x: 12, y: 8 } });
    await expect(page).toHaveURL(/\/es\/biblia\/mateo\/26#v-28$/);
    expect(await page.evaluate(() => localStorage.getItem("doctrina-translation"))).toBe("kjv");
    await expect(page.locator("#v-28")).toHaveAttribute("data-marked", "");
    await page.goBack();
    await expect(page.locator(list)).toBeVisible();
    await page.locator(highlightItem("h112")).click({ position: { x: 20, y: 10 } });
    await expect(page).toHaveURL(/\/es\/biblia\/juan\/6#v-32-33$/);
  });

  test("a Father's note opens the work at its paragraph", async ({ page }) => {
    test.skip(!hasFathers, "needs the Fathers corpus");
    await seed(page);
    await openPage(page);
    await page
      .locator(noteItem("n-father"))
      .getByRole("button", { name: /Abrir 1 Clemente 1 en el lector/ })
      .click();
    await expect(page).toHaveURL(/\/es\/historia\/obras\/1-clement#d-1$/);
    expect(await page.evaluate(() => localStorage.getItem("doctrina-father-edition"))).toBe("en");
  });

  test("another tab's change reaches the page, and the reader's R1 selector saves folders", async ({
    page,
    context,
  }) => {
    await seed(page);
    await openPage(page);
    const other = await context.newPage();
    await other.goto(route);
    await other.locator(field("n-exod")).click();
    await other.keyboard.press("End");
    await other.keyboard.type(" Desde otra pestaña.");
    await other.keyboard.press("Tab");
    await expect(page.locator(field("n-exod"))).toHaveValue("Sin carpeta. Desde otra pestaña.");

    await other.goto("/es/biblia/juan/6");
    await other.locator("#v-40 [role=button]").first().click();
    const panel = other.locator('aside[data-side-panel][aria-label="Detalle del versículo"]');
    await panel.getByRole("button", { name: "Nota", exact: true }).click();
    const picker = panel.locator("[data-folder-picker]");
    await expect(picker.getByRole("button")).toHaveText("Sin carpeta");
    const gap = await picker.evaluate(
      (element) => element.getBoundingClientRect().top - element.previousElementSibling!.getBoundingClientRect().bottom,
    );
    expect(gap).toBe(16);
    await picker.getByRole("button").click();
    const menu = other.locator('[data-folder-menu="radio"]');
    await expect(menu.getByRole("menuitemradio", { name: "Sin carpeta" })).toHaveAttribute("aria-checked", "true");
    await menu.getByRole("textbox", { name: "Nombre de la carpeta nueva" }).fill("Resurrección");
    await menu.getByRole("button", { name: "Crear" }).click();
    await expect(picker.getByRole("button")).toHaveText("Resurrección");
    await panel.locator('textarea[aria-label="Tu nota"]').fill("La voluntad del Padre.");
    await expect
      .poll(async () =>
        (await stored(other, "doctrina-notes")).some((entry) => entry.text === "La voluntad del Padre."),
      )
      .toBe(true);
    const created = (await stored(other, "doctrina-notes")).find((entry) => entry.text === "La voluntad del Padre.")!;
    const folder = (await stored(other, "doctrina-folders")).find((entry) => entry.name === "Resurrección")!;
    expect(created.folderIds).toEqual([folder.id]);
    await expect(page.locator(noteItem(String(created.id)))).toContainText("Juan 6:40");
    await expect(
      page.locator(noteItem(String(created.id))).getByRole("button", { name: "Resurrección" }),
    ).toBeVisible();
    await picker.getByRole("button").click();
    await menu.getByRole("menuitemradio", { name: "Sin carpeta" }).click();
    await expect(page.locator(noteItem(String(created.id))).getByRole("button", { name: "Resurrección" })).toHaveCount(
      0,
    );
  });

  test("keyboard reaches the note and «Editar»; a tap on the note box edits it", async ({ page }) => {
    await seed(page);
    await openPage(page);
    await page.locator(noteItem("n-gen")).getByRole("button", { name: "Abrir Génesis 14:18 en el lector" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(field("n-gen"))).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator(noteItem("n-gen")).getByRole("button", { name: "Melquisedec" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator(noteItem("n-gen")).getByRole("button", { name: "Editar", exact: true })).toBeFocused();

    const client = await page.context().newCDPSession(page);
    const box = (await page.locator(`${noteItem("n-exod")} [data-note-box]`).boundingBox())!;
    const point = { x: box.x + 20, y: box.y + 15 };
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator(field("n-exod"))).toBeFocused();
    await expect(page).toHaveURL(/mis-notas$/);
  });

  for (const width of [360, 390, 768, 1536, 1728]) {
    test(`no sideways scroll at ${width} px; the note goes first on a phone`, async ({ page }) => {
      await seed(page, { notes, highlights, folders, theme: "dark" });
      await openPage(page, width);
      expect(await horizontalOverflow(page)).toBe(0);
      const box = (await page.locator(`${noteItem("n-john35")} [data-note-box]`).boundingBox())!;
      const verse = (await page.locator(`${noteItem("n-john35")} .note-pair > p`).boundingBox())!;
      if (width <= 720) expect(box.y).toBeLessThan(verse.y);
      else expect(box.x).toBeGreaterThan(verse.x + verse.width);
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
    });
  }

  test("filters animate as the site's lists, and not at all with reduced motion", async ({ page }) => {
    await seed(page);
    await openPage(page);
    const durations = await page.evaluate(() => {
      (document.querySelector('[aria-label="Solo celeste"]') as HTMLButtonElement).click();
      return document
        .querySelector("[data-notes-list]")!
        .getAnimations({ subtree: true })
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration);
    });
    expect(durations).toContain(380);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(700);
    const none = await page.evaluate(() => {
      (document.querySelector('[aria-label="Solo celeste"]') as HTMLButtonElement).click();
      return document
        .querySelector("[data-notes-list]")!
        .getAnimations({ subtree: true })
        .map(
          (animation) =>
            `${animation.constructor.name} ${(animation as CSSTransition).transitionProperty ?? animation.id}`,
        );
    });
    expect(none).toEqual([]);
  });

  test("menus take arrow keys, and Escape closes the menu before clearing the search", async ({ page }) => {
    await seed(page);
    await openPage(page);
    await page.getByRole("textbox", { name: "Buscar en tus notas y subrayados" }).fill("pan");
    await page.locator(chips).getByRole("button", { name: "Nueva carpeta" }).click();
    const menu = page.locator('[data-folder-menu="radio"]');
    await expect(menu.getByRole("menuitemradio").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitemradio").nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(menu.getByRole("menuitemradio").last()).toBeFocused();
    await page.keyboard.press("/");
    await page.getByRole("textbox", { name: "Buscar en tus notas y subrayados" }).focus();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Buscar en tus notas y subrayados" })).toHaveValue("pan");
  });

  test("the note box keeps its own surface while editing", async ({ page }) => {
    await seed(page);
    await openPage(page);
    await page.locator(field("n-exod")).click();
    await expect(page.locator(field("n-exod"))).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("«Borrar» on a note asks with the reader's hold-to-delete dialog, then «Deshacer» brings it back", async ({
    page,
  }) => {
    await seed(page);
    await openPage(page);
    const exod = page.locator(noteItem("n-exod"));
    await exod.getByRole("button", { name: "Borrar", exact: true }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Borrar esta nota");
    await expect(dialog).toContainText("Éxodo 12:8");
    await expect(dialog).toContainText("Sin carpeta.");
    await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(exod).toHaveCount(1);
    await exod.getByRole("button", { name: "Borrar", exact: true }).click();
    await dialog.getByRole("button", { name: "Mantener para borrar" }).focus();
    await page.keyboard.down("Enter");
    await page.waitForTimeout(3300);
    await page.keyboard.up("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(exod).toHaveCount(0);
    expect((await stored(page, "doctrina-notes")).some((entry) => entry.id === "n-exod")).toBe(false);
    await expect(page.locator(undoBar)).toContainText("Nota borrada.");
    await expect(
      page
        .locator("main")
        .getByRole("button", { name: /^Abrir / })
        .first(),
    ).toBeVisible();
    await page.locator(undoBar).getByRole("button", { name: "Deshacer" }).click();
    await expect(exod).toHaveCount(1);
    await page.reload();
    await expect(page.locator(noteItem("n-exod"))).toHaveCount(1);
  });

  test("a folder can be renamed and deleted from its chip; its notes stay and «Deshacer» restores it", async ({
    page,
    context,
  }) => {
    await seed(page);
    await openPage(page);
    const chip = page.locator(chips).locator('[data-id="f-f-pan"]');
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(chip).toHaveAttribute("aria-haspopup", "menu");
    await chip.click();
    const menu = page.locator('[data-folder-menu="actions"]');
    const name = menu.getByRole("textbox", { name: "Nuevo nombre de la carpeta" });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Pan de vida");
    await expect(menu.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(chip).toBeFocused();
    await chip.click();
    await name.fill("Pan de vida (Juan 6)");
    await page.keyboard.press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(chip).toContainText("Pan de vida (Juan 6)");
    await expect(
      page.locator(noteItem("n-john35")).getByRole("button", { name: "Pan de vida (Juan 6)" }),
    ).toBeVisible();
    expect((await stored(page, "doctrina-folders")).find((folder) => folder.id === "f-pan")?.name).toBe(
      "Pan de vida (Juan 6)",
    );

    const reader = await context.newPage();
    await reader.goto("/es/biblia/juan/6");
    await reader.locator("#v-35 [role=button]").first().click();
    const panel = reader.locator('aside[data-side-panel][aria-label="Detalle del versículo"]');
    await panel.locator("li button").first().click();
    await expect(panel.locator("[data-folder-picker] button")).toHaveText("Pan de vida (Juan 6)");

    await chip.click();
    await menu.getByRole("menuitem", { name: "Borrar carpeta" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Borrar esta carpeta");
    await expect(dialog).toContainText("2 notas quedan guardadas; solo salen de esta carpeta.");
    await dialog.getByRole("button", { name: "Mantener para borrar" }).focus();
    await page.keyboard.down("Enter");
    await page.waitForTimeout(3300);
    await page.keyboard.up("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(chips).locator('[data-id="f-f-pan"]')).toHaveCount(0);
    await expect(page.locator(chips).getByRole("button", { name: /^Todas/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(noteItem("n-john35"))).toHaveCount(1);
    expect((await stored(page, "doctrina-notes")).find((entry) => entry.id === "n-john35")?.folderIds).toEqual([]);
    await expect(page.locator(undoBar)).toContainText("Carpeta borrada.");
    await expect(panel.locator("[data-folder-picker] button")).toHaveText("Sin carpeta");
    await page.locator(undoBar).getByRole("button", { name: "Deshacer" }).click();
    await expect(page.locator(chips).locator('[data-id="f-f-pan"]')).toContainText("2");
    await expect(
      page.locator(noteItem("n-john35")).getByRole("button", { name: "Pan de vida (Juan 6)" }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator(chips).locator('[data-id="f-f-pan"]')).toContainText("Pan de vida (Juan 6)");
  });

  test("the note being edited shows a quiet darker border, no ring", async ({ page }) => {
    await seed(page);
    await openPage(page);
    const box = page.locator(`${noteItem("n-exod")} [data-note-box]`);
    const rest = await box.evaluate((element) => getComputedStyle(element).borderTopColor);
    await page.locator(field("n-exod")).click();
    await expect(box).not.toHaveCSS("border-top-color", rest);
    await expect(box).toHaveCSS("outline-style", "none");
    const inkThree = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--color-ink-3").trim(),
    );
    expect(inkThree).not.toBe("");
  });

  test("the English page", async ({ page }) => {
    await seed(page);
    await page.goto("/en/my-notes");
    await expect(page.locator("main h1")).toHaveText("My notes and highlights");
    await expect(page.locator(noteItem("n-gen"))).toContainText("Genesis 14:18");
  });
});
