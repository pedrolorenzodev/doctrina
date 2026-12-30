import { expect, test, type Page, type Route } from "@playwright/test";
import type { FoundVerse, VerseSearchResponse } from "@doctrina/core/bible-search/response";
import { lookupQuery } from "@doctrina/core/bible-reference/lookup";
import { sectionOrder, wordsQuery, meaningQuery } from "@/features/shell/result-order";
import { printedPlace, printedPlaceOf, verseReference } from "@/content/verse-search/verse-place";
import { verseExcerpt } from "@/features/shell/verse-excerpt";
import { hasCorpus, horizontalOverflow, landingTop, traditionPath } from "./helpers";

const box = "[data-search-dialog]";
const input = `${box} [role=combobox]`;
const options = `${box} [role=listbox] [role=option]`;
const verseRows = `${box} [role=listbox] [data-id^="verses-"]`;
const meaningRows = `${box} [role=listbox] [data-id^="meaning-"]`;
const headings = `${box} [role=listbox] li[role=presentation][data-id^=heading]`;
const siteRow = `${box} [role=listbox] [role=option]:not([data-edition]):not([data-id^="more-"])`;
const verseApi = "**/api/verse-search?*";

async function openSearch(page: Page, path = traditionPath) {
  await page.goto(path);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.locator(input)).toBeFocused();
}

const type = (page: Page, text: string) => page.locator(input).fill(text);
const rowIds = (page: Page) =>
  page.locator(options).evaluateAll((rows) => rows.map((row) => row.getAttribute("data-id") ?? ""));
const selectedId = (page: Page) => page.locator(`${options}[data-selected]`).getAttribute("data-id");
async function scrollSettled(page: Page) {
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => scrollY);
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [300] },
    )
    .toBe(true);
}
const translation = (page: Page) => page.evaluate(() => localStorage.getItem("doctrina-translation"));

function fakeVerse(number: number, text = `Texto ${number} de prueba`, edition = "rv1909"): FoundVerse {
  return {
    id: `${edition}:John.6.${number}`,
    edition,
    abbreviation: edition.toUpperCase(),
    editionName: edition === "bsb" ? "Berean Standard Bible" : "Reina-Valera 1909",
    language: edition === "bsb" ? "en" : "es",
    reference: `Juan 6:${number}`,
    href: `/es/biblia/juan/6#v-${number}`,
    text,
    marks: [],
    quality: "all",
  };
}

type FakeAnswer = { words?: FoundVerse[]; total?: number; meaning?: FoundVerse[]; delay?: number; fail?: boolean };
type Asked = { query: string; mode: string; offset: number };

async function fakeSearch(page: Page, answerFor: (asked: Asked) => FakeAnswer): Promise<Asked[]> {
  const asked: Asked[] = [];
  await page.route(verseApi, async (route: Route) => {
    const params = new URL(route.request().url()).searchParams;
    const query = params.get("q") ?? "";
    if (query === "") return route.fulfill({ json: { query, total: 0, verses: [] } });
    const request = { query, mode: params.get("mode") ?? "words", offset: Number(params.get("offset")) };
    asked.push(request);
    const answer = answerFor(request);
    if (answer.delay) await new Promise((resolve) => setTimeout(resolve, answer.delay));
    if (answer.fail) return route.abort().catch(() => undefined);
    const all = (request.mode === "meaning" ? answer.meaning : answer.words) ?? [];
    const verses = all.slice(request.offset, request.offset + Number(params.get("limit")));
    const json: VerseSearchResponse = { query, total: answer.total ?? all.length, verses };
    return route.fulfill({ json }).catch(() => undefined);
  });
  return asked;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test.describe("rules without a browser", () => {
  const words = (text: string) => wordsQuery(lookupQuery(text, "es"), text);

  test("references are not searched as words; bare book names, phrases and verses with numbers are", () => {
    for (const text of ["Mateo 16:18", "juan 6:50; 53", "Juan 6:", "1 corintios 17", "Salmo 23", "a", " "])
      expect(words(text), text).toBeNull();
    for (const text of ["juan", "1 juan", "stumble", "144000 sellados", "santiago lengua", "we"])
      expect(words(text), text).toBe(text);
  });

  test("the meaning is asked for weak or few results, never for quoted, certain or book queries", () => {
    const results = (quality?: FoundVerse["quality"]) => ({
      verses: quality ? [{ ...fakeVerse(1), quality }] : [],
      pending: false,
      stale: false,
      failed: false,
    });
    expect(meaningQuery("tropezar", results())).toBeNull();
    expect(meaningQuery("todos tropezamos", results())).toBe("todos tropezamos");
    expect(meaningQuery("todos tropezamos", results("most"))).toBe("todos tropezamos");
    expect(meaningQuery("todos tropezamos", results("all"))).toBe("todos tropezamos");
    expect(meaningQuery("todos tropezamos", results("phrase"))).toBeNull();
    expect(meaningQuery("todos tropezamos muchas veces", results("all"))).toBeNull();
    expect(meaningQuery('"todos tropezamos"', results("most"))).toBeNull();
    expect(meaningQuery("santiago lengua", results("all"))).toBeNull();
    expect(meaningQuery("santiago lengua", results())).toBe("santiago lengua");
    expect(meaningQuery("todos tropezamos", { ...results("all"), pending: true })).toBeUndefined();
    expect(meaningQuery("todos tropezamos", { ...results(), failed: true })).toBeNull();
  });

  test("a verse moved to another chapter is cited by its own printed number, also as a recent", () => {
    const cited = (key: string, label?: string) => {
      const book = key.split(".")[0]!;
      const printed = printedPlace(key, label);
      for (const locale of ["es", "en"] as const)
        expect(printedPlaceOf(locale, book, verseReference(locale, book, printed))).toBe(printed);
      return (["es", "en"] as const).map((locale) => verseReference(locale, book, printed).replace(/\s/g, " "));
    };
    expect(cited("Acts.8.1a")).toEqual(["Hechos 8:1a", "Acts 8:1a"]);
    expect(cited("Sir.0.5")).toEqual(["Eclesiástico, prólogo", "Sirach, prologue"]);
    expect(cited("Bar.6.0", "")).toEqual(["Baruc 6", "Baruch 6"]);
    expect(cited("Jas.3.2")).toEqual(["Santiago 3:2", "James 3:2"]);
  });

  test("the marks an edition leaves at the edges are not doubled by ours", () => {
    const plain = (text: string) =>
      verseExcerpt(text, [], 200)
        .segments.map((segment) => segment.text)
        .join("");
    expect(plain("»¡Hemos pecado! ")).toBe("¡Hemos pecado!");
    expect(plain("Y dijo: «Sígueme.»")).toBe("Y dijo: «Sígueme.");
    expect(plain("Dijo «esto» y calló.")).toBe("Dijo «esto» y calló.");
  });

  test("the site goes first only when one title holds every typed word whole", () => {
    const titles = ["La Eucaristía", "Ignacio de Antioquía"];
    for (const query of ["eucaristia", "IGNACIO", "ignacio antioquía"])
      expect(sectionOrder(query, titles)[1], query).toBe("site");
    for (const query of ["eucarist", "ignacio eucaristía", "tropezar", "la fe"])
      expect(sectionOrder(query, titles)[1], query).toBe("verses");
    expect(sectionOrder("eucaristía", titles).at(-1)).toBe("meaning");
  });

  test("a long verse is cut around the marked words, never through them", () => {
    const text = `${"palabra ".repeat(60)}tropezar muchas veces ${"final ".repeat(40)}`.trim();
    const at = text.indexOf("tropezar");
    const cut = verseExcerpt(text, [[at, at + 21]], 200);
    expect(cut.cutStart && cut.cutEnd).toBe(true);
    expect(cut.segments.filter((segment) => segment.marked).map((segment) => segment.text)).toEqual([
      "tropezar muchas veces",
    ]);
    expect(cut.segments.map((segment) => segment.text).join("").length).toBeLessThanOrEqual(200);
    const whole = verseExcerpt("En el principio", [[6, 15]], 200);
    expect([whole.cutStart, whole.cutEnd]).toEqual([false, false]);
  });
});

test.describe("with the real Bibles", () => {
  test.skip(!hasCorpus, "needs data/corpus/bibles");

  test("the route validates, caps, pages and is private", async ({ request }) => {
    const ask = (query: string) => request.get(`/api/verse-search?${query}`);
    expect((await ask("q=amor&lang=fr")).status()).toBe(400);
    const empty = await ask("q=%20&lang=es");
    expect(await empty.json()).toEqual({ query: "", total: 0, verses: [] });
    const first = await ask("q=amor&lang=es&limit=900");
    expect(first.headers()["cache-control"]).toContain("private");
    const page = (await first.json()) as VerseSearchResponse;
    expect(page.verses).toHaveLength(50);
    expect(page.total).toBeGreaterThan(50);
    const second = (await (await ask("q=amor&lang=es&limit=50&offset=50")).json()) as VerseSearchResponse;
    const ids = [...page.verses, ...second.verses].map((verse) => verse.id);
    expect(new Set(ids).size).toBe(100);
    const long = await ask(`q=${"porque de tal manera ".repeat(60)}&lang=es`);
    expect(long.status()).toBe(200);
    expect(((await long.json()) as VerseSearchResponse).query.length).toBeLessThanOrEqual(400);
    expect((await ask("q=amor&lang=es&offset=-4&limit=x&edition=../../etc&mode=other")).status()).toBe(200);
  });

  test("the reference is in the site's language and the link lands on a page that exists", async ({ request }) => {
    for (const [lang, reference] of [
      ["es", "Santiago 3:2"],
      ["en", "James 3:2"],
    ]) {
      const answer = await request.get(`/api/verse-search?q=we all stumble in many ways&lang=${lang}`);
      const [verse] = ((await answer.json()) as VerseSearchResponse).verses;
      expect(verse!.reference.replace(/\s/g, " ")).toBe(reference);
      expect((await request.get(verse!.href)).status()).toBe(200);
    }
  });

  test("a remembered phrase puts its verse first; Enter opens it, marked, in the translation that says it", async ({
    page,
  }) => {
    await openSearch(page);
    await type(page, "we all stumble in many ways");
    const first = page.locator(options).first();
    await expect(first).toContainText("Santiago 3:2");
    await expect(first).toContainText("Berean Standard Bible (BSB)");
    await expect(first.locator("mark")).toHaveText("We all stumble in many ways");
    await expect(first.locator("[lang=en]")).toHaveCount(1);
    await expect(first).toHaveAttribute("data-selected", "");
    await expect(page.locator(headings).first()).toHaveText("Versículos");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/es\/biblia\/santiago\/3#v-2$/);
    expect(await translation(page)).toBe("bsb");
    await expect(page.locator("#v-2")).toHaveAttribute("data-marked", "");
    await expect(page.locator("#v-2")).toContainText("We all stumble in many ways");
  });

  for (const hash of ["", "#v-5"]) {
    test(`on the same chapter${hash ? " and the same verse" : ""} only the translation changes, and the verse is marked in view`, async ({
      page,
    }) => {
      await openSearch(page, `/es/biblia/santiago/3${hash}`);
      await expect(page.locator("#v-5")).not.toContainText("tongue");
      if (hash) await expect(page.locator("#v-5")).not.toHaveAttribute("data-marked", "", { timeout: 4000 });
      await type(page, "the tongue is a small part of the body but it boasts");
      await expect(page.locator(options).first()).toContainText("Santiago 3:5");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/es\/biblia\/santiago\/3#v-5$/);
      await expect(page.locator("#v-5")).toContainText("tongue");
      await expect(page.locator("#v-5")).toHaveAttribute("data-marked", "");
      await expect(page.locator("#v-5")).toBeInViewport();
    });
  }

  test("the language typed decides the text, whatever translation was opened last", async ({ request }) => {
    const first = async (query: string, lang: string, edition: string) => {
      const params = new URLSearchParams({ q: query, lang, edition });
      const answer = (await (await request.get(`/api/verse-search?${params}`)).json()) as VerseSearchResponse;
      return answer.verses[0]!;
    };
    expect((await first("amor", "es", "bsb")).language).toBe("es");
    expect((await first("el señor es mi pastor", "es", "kjv")).edition).toBe("rv1909");
    expect((await first("in the beginning god created", "es", "rv1909")).language).toBe("en");
    expect((await first("the lord is my shepherd", "es", "kjv")).edition).toBe("kjv");
    expect((await first("the lord is my shepherd", "es", "rv1909")).edition).toBe("web-c");
    expect((await first("jerusalem", "es", "bsb")).language).toBe("es");
    expect((await first("jerusalem", "en", "rv1909")).language).toBe("en");
  });

  test("from further down the chapter, changing the translation does not pull the page back", async ({ page }) => {
    await page.goto("/es/biblia/juan/6");
    await page.locator("#v-40").evaluate((verse) => verse.scrollIntoView({ block: "start" }));
    await scrollSettled(page);
    await page.keyboard.press("ControlOrMeta+k");
    await type(page, "there is a boy here who has five barley loaves and two small fish");
    await expect(page.locator(options).first()).toContainText("Juan 6:9");
    await page.keyboard.press("Enter");
    await expect(page.locator("#v-9")).toHaveAttribute("data-marked", "");
    await page.waitForTimeout(500);
    expect(await translation(page)).not.toBe("rv1909");
    await expect(page.locator("#v-9")).toBeInViewport({ ratio: 1 });
  });

  test("a chapter reached by scrolling opens its own verse, not the same number of the first chapter", async ({
    page,
  }) => {
    await page.goto("/es/biblia/santiago/3");
    await expect
      .poll(
        async () => {
          await page.mouse.move(700, 500);
          await page.mouse.wheel(0, 900);
          return page.url();
        },
        { timeout: 15_000 },
      )
      .toMatch(/santiago\/4$/);
    await scrollSettled(page);
    await page.keyboard.press("ControlOrMeta+k");
    await type(page, "resist the devil and he will flee from you");
    await expect(page.locator(options).first()).toContainText("Santiago 4:7");
    await page.keyboard.press("Enter");
    const verse = page.locator('[data-stream-chapter="Jas/4"] [id$="v-7"]');
    await expect(verse).toHaveAttribute("data-marked", "");
    await expect(verse).toBeInViewport();
    await expect(page).toHaveURL(/santiago\/4#v-7$/);
  });

  test("a reference looked up in a chapter reached by scrolling opens there, one verse, a range or the chapter", async ({
    page,
  }) => {
    await page.goto("/es/biblia/juan/6");
    const seventh = page.locator('[data-stream-chapter="John/7"]');
    const reach = async () => {
      await page.mouse.move(700, 500);
      await page.mouse.wheel(0, 1500);
      return page.url();
    };
    await expect.poll(reach, { timeout: 25_000 }).toMatch(/juan\/7$/);
    await scrollSettled(page);
    const lookUp = async (reference: string) => {
      await page.keyboard.press("ControlOrMeta+k");
      await type(page, reference);
      await expect(page.locator(options).first()).toHaveAttribute("data-id", "lookup-open");
      await page.keyboard.press("Enter");
    };
    await lookUp("Juan 7:5");
    await expect(seventh.locator('[id$="v-5"]')).toHaveAttribute("data-marked", "");
    await expect(seventh.locator('[id$="v-5"]')).toBeInViewport();
    await expect(page).toHaveURL(/juan\/7#v-5$/);
    await lookUp("Juan 7:8-9");
    await expect(seventh.locator('[id$="v-8"]')).toHaveAttribute("data-marked", "");
    await expect(seventh.locator('[id$="v-9"]')).toHaveAttribute("data-marked", "");
    await expect(page).toHaveURL(/juan\/7#v-8-9$/);
    await lookUp("Juan 7");
    await expect
      .poll(async () => Math.abs((await seventh.boundingBox())!.y - (await landingTop(page))))
      .toBeLessThanOrEqual(4);
  });

  test("a common word shows five verses and the total; «Ver más» adds twenty in place, twice", async ({ page }) => {
    await openSearch(page);
    await type(page, "tropezar");
    await expect(page.locator(verseRows)).toHaveCount(5);
    await expect(page.locator(headings).first()).toHaveText(/^Versículos\s*\d+ en total$/);
    const before = await rowIds(page);
    for (let step = 0; step < 5; step += 1) await page.keyboard.press("ArrowDown");
    expect(await selectedId(page)).toBe("more-verses");
    await expect(page.locator(`${box} [data-id=more-verses]`)).toHaveText("Ver 20 más");
    await page.keyboard.press("Enter");
    await expect(page.locator(verseRows)).toHaveCount(25);
    const after = await rowIds(page);
    expect(after.slice(0, 5)).toEqual(before.slice(0, 5));
    expect(await selectedId(page)).toBe(after[5]);
    await expect(page.locator(input)).toBeFocused();
    await page.locator(`${box} [data-id=more-verses]`).click();
    await expect(page.locator(verseRows)).toHaveCount(45);
    expect((await rowIds(page)).slice(0, 25)).toEqual(after.slice(0, 25));
  });

  test("a site title goes first with the verses after it; a book name offers the lookup and the verses", async ({
    page,
  }) => {
    await openSearch(page);
    await type(page, "Ignacio");
    await expect(page.locator(options).first()).toContainText("Ignacio");
    await type(page, "juan");
    await expect(page.locator(options).first()).toHaveAttribute("data-id", "lookup-open");
    await expect(page.locator(verseRows).first()).toBeAttached();
    const ids = await rowIds(page);
    expect(ids[0]).toBe("lookup-open");
  });

  test("the words selected in the reader open the box with their verse", async ({ page }) => {
    await page.goto("/es/biblia/juan/6");
    await page.locator("#v-35").scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const walker = document.createTreeWalker(document.querySelector("#v-35")!, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.textContent!.indexOf("pan de vida");
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + "pan de vida".length);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(range);
        document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
        return;
      }
      throw new Error("words not found");
    });
    await page.locator("[role=toolbar] button", { hasText: "Buscar" }).click();
    await expect(page.locator(input)).toHaveValue("pan de vida");
    await expect(page.locator(verseRows).filter({ hasText: "Juan 6:" }).first()).toBeVisible();
  });
});

test("a reference asks for no verses", async ({ page }) => {
  const asked = await fakeSearch(page, () => ({ words: [fakeVerse(1)] }));
  await openSearch(page);
  await type(page, "Mateo 16:18");
  await expect(page.locator(options).first()).toHaveAttribute("data-id", "lookup-open");
  await page.waitForTimeout(700);
  expect(asked).toEqual([]);
  await expect(page.locator(verseRows)).toHaveCount(0);
});

test("the previous verses stay, with no empty frame, until the new ones arrive", async ({ page }) => {
  await fakeSearch(page, ({ query }) => ({
    words: query === "pan" ? [1, 2].map((n) => fakeVerse(n)) : [2, 3].map((n) => fakeVerse(n)),
    delay: query === "pan" ? 0 : 1200,
  }));
  await openSearch(page);
  await type(page, "pan");
  await expect(page.locator(verseRows)).toHaveCount(2);
  await page.waitForTimeout(700);
  const fewest = page.evaluate(
    (selector) =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let least = Infinity;
        const tick = () => {
          least = Math.min(least, document.querySelectorAll(selector).length);
          if (performance.now() - start < 2200) requestAnimationFrame(tick);
          else resolve(least);
        };
        tick();
      }),
    verseRows,
  );
  await type(page, "pan vivo");
  await page.waitForTimeout(250);
  expect(await rowIds(page)).toEqual(["verses-John.6.1", "verses-John.6.2"]);
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.2", "verses-John.6.3"]);
  expect(await fewest).toBe(2);
});

test("typing fast does not ask at every letter, and going back a letter answers at once with none", async ({
  page,
}) => {
  const asked = await fakeSearch(page, ({ query }) => ({ words: [fakeVerse(query.length)] }));
  await openSearch(page);
  await page.locator(input).pressSequentially("camino", { delay: 15 });
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.6"]);
  expect(asked.at(-1)!.query).toBe("camino");
  expect(asked.length).toBeLessThan(5);
  await type(page, "caminos");
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.7"]);
  const sent = asked.length;
  await page.keyboard.press("Backspace");
  expect(await rowIds(page)).toEqual(["verses-John.6.6"]);
  await page.waitForTimeout(300);
  expect(asked).toHaveLength(sent);
});

test("a weak best match opens with two verses, so the similar ones are in view, and «Ver más» shows the rest", async ({
  page,
}) => {
  await fakeSearch(page, ({ query, mode }) => ({
    words: [1, 2, 3, 4, 5, 6].map((n) => ({ ...fakeVerse(n), quality: query.startsWith("todos") ? "most" : "all" })),
    meaning: mode === "meaning" ? [20, 21, 22].map((n) => fakeVerse(n)) : [],
    delay: mode === "meaning" ? 300 : 0,
  }));
  await openSearch(page);
  await type(page, "todos fallamos");
  await expect(page.locator(verseRows)).toHaveCount(2);
  await expect(page.locator(meaningRows)).toHaveCount(3);
  await expect(page.locator(verseRows)).toHaveCount(2);
  await expect(page.locator(meaningRows).first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(`${box} [data-id=more-verses]`)).toHaveText("Ver 4 más");
  await page.locator(`${box} [data-id=more-verses]`).click();
  await expect(page.locator(verseRows)).toHaveCount(6);
  await type(page, "camina siempre");
  await expect(page.locator(verseRows)).toHaveCount(5);
});

test("a slow old answer never replaces a newer one", async ({ page }) => {
  await fakeSearch(page, ({ query }) => ({
    words: [fakeVerse(query === "camina" ? 1 : 2)],
    delay: query === "camina" ? 700 : 0,
  }));
  await openSearch(page);
  await type(page, "camina");
  await page.waitForTimeout(200);
  await type(page, "caminas");
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.2"]);
  await page.waitForTimeout(800);
  expect(await rowIds(page)).toEqual(["verses-John.6.2"]);
});

test("Enter pressed before the first answer waits for it and opens the first verse", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [fakeVerse(35)], delay: 1000 }));
  await openSearch(page);
  await type(page, "carne");
  await expect(page.locator(siteRow).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  await expect(page.locator(box)).toHaveAttribute("data-open", "true");
  await expect(page).toHaveURL(/#v-35$/);
});

test("Enter never opens a verse of an older text: it waits, shows that it works, and opens the right one", async ({
  page,
}) => {
  await fakeSearch(page, ({ query }) =>
    query === "tropezar" ? { words: [fakeVerse(1)] } : { words: [fakeVerse(35)], delay: 2500 },
  );
  await openSearch(page);
  await type(page, "tropezar");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await type(page, "tropezar en piedra");
  await page.keyboard.press("Enter");
  await expect(page.locator(box)).toContainText("Buscando…");
  await page.waitForTimeout(700);
  await expect(page).toHaveURL(traditionPath);
  await expect(page).toHaveURL(/#v-35$/);
});

test("an old verse chosen with the arrows is not opened by Enter; if the new answer lacks it, nothing opens", async ({
  page,
}) => {
  await fakeSearch(page, ({ query }) =>
    query === "tropezar" ? { words: [1, 2].map((n) => fakeVerse(n)) } : { words: [fakeVerse(35)], delay: 1200 },
  );
  await openSearch(page);
  await type(page, "tropezar");
  await expect(page.locator(verseRows)).toHaveCount(2);
  await type(page, "tropezar en piedra");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.35"]);
  await page.waitForTimeout(300);
  await expect(page.locator(box)).toHaveAttribute("data-open", "true");
});

test("typing, Esc or a failure cancel that wait; a site title opens at once", async ({ page }) => {
  await fakeSearch(page, ({ query }) =>
    query === "carne" ? { fail: true, delay: 300 } : { words: [fakeVerse(35)], delay: 900 },
  );
  await openSearch(page);
  await type(page, "carnes");
  await page.keyboard.press("Enter");
  await type(page, "carne");
  await page.keyboard.press("Enter");
  await expect(page.locator(`${box} [data-id=verses-failed]`)).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator(box)).toHaveAttribute("data-open", "true");
  await type(page, "camina");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1200);
  await expect(page).toHaveURL(traditionPath);
  await openSearch(page);
  await type(page, "eucaristía");
  await expect(page.locator(siteRow).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/doctrinas\/eucaristia$/, { timeout: 800 });
});

test("typing fast on a slow line keeps the list full, the box still and two requests at most", async ({ page }) => {
  let flying = 0;
  let most = 0;
  await page.route(verseApi, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const query = params.get("q") ?? "";
    const words = params.get("mode") === "words" && query !== "";
    if (words) most = Math.max(most, (flying += 1));
    await new Promise((resolve) => setTimeout(resolve, 180));
    if (words) flying -= 1;
    const verses = words ? [1, 2, 3, 4, 5].map((n) => fakeVerse(n, `${query} ${n}`)) : [];
    await route.fulfill({ json: { query, total: verses.length, verses } }).catch(() => undefined);
  });
  await openSearch(page);
  const watched = page.evaluate(
    ([rows, ends]) =>
      new Promise<{ emptied: number; shrank: number }>((resolve) => {
        const input = document.querySelector<HTMLInputElement>("[data-search-dialog] [role=combobox]")!;
        const dialog = document.querySelector<HTMLElement>("[data-search-dialog]")!;
        let highest = 0;
        let emptied = 0;
        let shrank = 0;
        let doneAt = 0;
        const tick = () => {
          const rowsNow = document.querySelectorAll(rows!).length;
          if (input.value.length >= 2) {
            if (highest > 0 && rowsNow === 0) emptied += 1;
            const height = dialog.offsetHeight;
            if (height < highest - 1) shrank += 1;
            if (rowsNow > 0) highest = Math.max(highest, height);
          }
          if (input.value === ends && !doneAt) doneAt = performance.now();
          if (doneAt && performance.now() - doneAt > 170) resolve({ emptied, shrank });
          else requestAnimationFrame(tick);
        };
        tick();
      }),
    [options, "todos tropezamos muchas veces"],
  );
  await page.locator(input).pressSequentially("todos tropezamos muchas veces", { delay: 60 });
  expect(await watched).toEqual({ emptied: 0, shrank: 0 });
  await expect(page.locator(verseRows).first()).toContainText("todos tropezamos muchas veces 1");
  expect(most).toBeLessThanOrEqual(2);
});

test("while typing, answers for the beginning of the text are shown; the final text wins", async ({ page }) => {
  await fakeSearch(page, ({ query }) => ({ words: [fakeVerse(query.length)], delay: query === "camino" ? 1200 : 150 }));
  await openSearch(page);
  await type(page, "cami");
  await page.waitForTimeout(110);
  await type(page, "camino");
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.4"]);
  await expect.poll(() => rowIds(page)).toEqual(["verses-John.6.6"]);
});

test("the row chosen with the arrows or the pointer stays chosen when verses arrive above it", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [1, 2, 3].map((n) => fakeVerse(n)), delay: 600 }));
  await openSearch(page);
  await type(page, "carne");
  await expect(page.locator(siteRow).first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const chosen = await selectedId(page);
  await expect(page.locator(verseRows)).toHaveCount(3);
  expect(await selectedId(page)).toBe(chosen);
  expect((await rowIds(page)).indexOf(chosen!)).toBe(4);
});

test("with a site title typed, the order is the same before and after the verses arrive", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [fakeVerse(1)], delay: 400 }));
  await openSearch(page);
  await type(page, "eucaristía");
  await expect(page.locator(siteRow).first()).toBeVisible();
  const before = await rowIds(page);
  await expect(page.locator(verseRows)).toHaveCount(1);
  const after = await rowIds(page);
  expect(after.slice(0, before.length)).toEqual(before);
  expect(after.at(-1)).toBe("verses-John.6.1");
});

test("«Parecidos por significado» arrives last, without repeated verses, and moves nothing above it", async ({
  page,
}) => {
  const asked = await fakeSearch(page, ({ mode }) => ({
    words: [1, 2].map((n) => fakeVerse(n)),
    meaning: [2, 10, 11, 12, 13].map((n) => fakeVerse(n, `Idea ${n}`, "bsb")),
    delay: mode === "meaning" ? 900 : 0,
  }));
  await openSearch(page);
  await type(page, "todos tropezamos");
  await expect(page.locator(verseRows)).toHaveCount(2);
  await page.waitForTimeout(700);
  const tops = () => page.locator(verseRows).evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().top));
  const before = await tops();
  await expect(page.locator(meaningRows)).toHaveCount(3);
  expect(await tops()).toEqual(before);
  await expect(page.locator(headings).last()).toHaveText("Parecidos por significado");
  expect((await rowIds(page)).slice(2)).toEqual([
    "meaning-John.6.10",
    "meaning-John.6.11",
    "meaning-John.6.12",
    "more-meaning",
  ]);
  await page.locator(`${box} [data-id=more-meaning]`).click();
  await expect(page.locator(meaningRows)).toHaveCount(4);
  await expect(page.locator(`${box} [data-id=more-meaning]`)).toHaveCount(0);
  await type(page, "tropezamos");
  await expect(page.locator(meaningRows)).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(asked.filter(({ mode }) => mode === "meaning").map(({ query }) => query)).toEqual(["todos tropezamos"]);
});

test("without the meaning search, or if it fails, nothing is said", async ({ page }) => {
  await fakeSearch(page, ({ mode }) => (mode === "meaning" ? { fail: true } : { words: [fakeVerse(1)] }));
  await openSearch(page);
  await type(page, "todos tropezamos");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await page.waitForTimeout(700);
  await expect(page.locator(headings)).toHaveText(["Versículos"]);
});

test("a failed search is retried once by itself", async ({ page }) => {
  let failures = 1;
  const asked = await fakeSearch(page, () => (failures-- > 0 ? { fail: true } : { words: [fakeVerse(1)] }));
  await openSearch(page);
  await type(page, "tropezar");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await expect(page.locator(`${box} [data-id=verses-failed]`)).toHaveCount(0);
  expect(asked).toHaveLength(2);
});

test("if it fails twice the box says so, never that nothing matches, and the next letter asks again", async ({
  page,
}) => {
  let failing = true;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const asked = await fakeSearch(page, () => (failing ? { fail: true } : { words: [fakeVerse(1)] }));
  await openSearch(page);
  await type(page, "zzzz");
  const failed = page.locator(`${box} [data-id=verses-failed]`);
  await expect(failed).toHaveText("No se pudo buscar en la Biblia. Se reintenta al escribir.");
  await expect(page.locator(`${box} [data-id=none]`)).toHaveCount(0);
  expect(asked).toHaveLength(2);
  await type(page, "carne");
  await expect(page.locator(siteRow)).toHaveCount(5);
  await expect(failed).toBeVisible();
  failing = false;
  await type(page, "carnes");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await expect(failed).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("«Nada coincide» waits for every search", async ({ page }) => {
  await fakeSearch(page, ({ mode }) => ({ delay: mode === "meaning" ? 700 : 300 }));
  await openSearch(page);
  await type(page, "zzzz qqqq");
  await page.waitForTimeout(700);
  await expect(page.locator(`${box} [data-id=none]`)).toHaveCount(0);
  await expect(page.locator(`${box} [data-id=none]`)).toContainText("Nada coincide con «zzzz qqqq»");
});

test("the count that is read aloud includes the verses and waits for the typing to stop", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [1, 2, 3, 4, 5, 6].map((n) => fakeVerse(n)), total: 6 }));
  await openSearch(page);
  const whenRowsArrive = page.evaluate(
    ([rows, live]) =>
      new Promise<string | null>((resolve) => {
        new MutationObserver((_, observer) => {
          if (!document.querySelector(rows!)) return;
          observer.disconnect();
          resolve([...document.querySelectorAll(live!)].at(-1)!.textContent);
        }).observe(document.querySelector("#search-results")!, { childList: true });
      }),
    [verseRows, `${box} p[role=status]`],
  );
  await type(page, "tropezar");
  expect(await whenRowsArrive).toBe("");
  await expect(page.locator(verseRows)).toHaveCount(5);
  const status = page.locator(`${box} p[role=status]`).last();
  await expect(status).toHaveText("6 resultados");
});

test("an opened verse is a recent that reopens in its translation, beside the old recents", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("doctrina-search-recents"))
      localStorage.setItem("doctrina-search-recents", "doctrine:eucharist\nlookup:Salmo 23");
  });
  await fakeSearch(page, () => ({ words: [fakeVerse(35, "I am the bread of life", "bsb")] }));
  await openSearch(page);
  await type(page, "bread of life");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#v-35$/);
  await page.evaluate(() => localStorage.setItem("doctrina-translation", "rv1909"));
  await openSearch(page);
  const recent = page.locator(`${options}[data-id^="verse:"]`);
  await expect(page.locator(`${options}[data-id="recent-lookup-Salmo 23"]`)).toHaveCount(1);
  await expect(page.locator(`${options}[data-id="doctrine:eucharist"]`)).toHaveCount(1);
  await expect(recent).toContainText("Juan 6:35");
  await expect(recent).toContainText("Berean Standard Bible");
  await expect(recent).not.toContainText("·");
  await recent.click();
  await expect(page).toHaveURL(/\/es\/biblia\/juan\/6#v-35$/);
  expect(await translation(page)).toBe("bsb");
});

test("on a phone nothing overflows, every row can be touched and long verses are cut", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const long = `${"Y aconteció que en aquellos días ".repeat(12)}tropezar en la piedra.`;
  const at = long.indexOf("tropezar");
  await fakeSearch(page, () => ({
    words: [1, 2, 3, 4, 5, 6].map((n) => ({ ...fakeVerse(n, long), marks: [[at, at + 8]] as [number, number][] })),
  }));
  await openSearch(page);
  await type(page, "tropezar");
  await expect(page.locator(verseRows)).toHaveCount(5);
  await page.waitForTimeout(700);
  await expect(page.locator(`${verseRows} mark`)).toHaveText(Array(5).fill("tropezar"));
  expect(await horizontalOverflow(page)).toBe(0);
  const heights = await page
    .locator(options)
    .evaluateAll((rows) => rows.map((row) => [row.getBoundingClientRect().height, row.scrollWidth - row.clientWidth]));
  for (const [height, extra] of heights) {
    expect(height).toBeGreaterThanOrEqual(44);
    expect(height).toBeLessThan(170);
    expect(extra).toBeLessThanOrEqual(0);
  }
  await type(page, "x".repeat(70));
  await expect(page.locator(verseRows)).toHaveCount(5);
  const sideways = () => page.locator("#search-results").evaluate((list) => list.scrollWidth - list.clientWidth);
  expect(await sideways()).toBeLessThanOrEqual(0);
  await page.unroute(verseApi);
  await fakeSearch(page, () => ({}));
  await type(page, "z".repeat(70));
  await expect(page.locator(`${box} [data-id=none]`)).toBeVisible();
  expect(await sideways()).toBeLessThanOrEqual(0);
  await context.close();
});

test("a tap on a row that has just moved under the finger does nothing", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [fakeVerse(1)], delay: 400 }));
  await openSearch(page);
  await type(page, "carne");
  await expect(page.locator(siteRow).first()).toBeVisible();
  await page.evaluate((selector) => {
    const list = document.querySelector("[data-search-dialog] [role=listbox]")!;
    new MutationObserver(() => {
      const verse = document.querySelector<HTMLElement>(selector);
      requestAnimationFrame(() => verse?.click());
    }).observe(list, { childList: true });
  }, verseRows);
  await expect(page.locator(verseRows)).toHaveCount(1);
  await page.waitForTimeout(400);
  await expect(page.locator(box)).toHaveAttribute("data-open", "true");
  await page.locator(verseRows).click();
  await expect(page).toHaveURL(/#v-1$/);
});

test("under reduced motion verses appear without any animation", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await fakeSearch(page, () => ({ words: [1, 2].map((n) => fakeVerse(n)) }));
  await openSearch(page);
  await type(page, "carne");
  await expect(page.locator(verseRows)).toHaveCount(2);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await context.close();
});

test("rows that were still fading in keep fading when the verses arrive", async ({ page }) => {
  await fakeSearch(page, () => ({ words: [fakeVerse(1)], delay: 60 }));
  await openSearch(page);
  const steps = page.evaluate(
    (selector) =>
      new Promise<number>((resolve) => {
        const last = new Map<Element, number>();
        let largest = 0;
        const start = performance.now();
        const tick = () => {
          for (const row of document.querySelectorAll(selector)) {
            const opacity = Number(getComputedStyle(row).opacity);
            largest = Math.max(largest, opacity - (last.get(row) ?? opacity));
            last.set(row, opacity);
          }
          if (performance.now() - start < 1500) requestAnimationFrame(tick);
          else resolve(largest);
        };
        tick();
      }),
    options,
  );
  await type(page, "carne");
  await expect(page.locator(verseRows)).toHaveCount(1);
  expect(await steps).toBeLessThan(0.6);
});

test("the opened verse lands under the top bar like every link", async ({ page }) => {
  test.skip(!hasCorpus, "needs data/corpus/bibles");
  await fakeSearch(page, () => ({ words: [fakeVerse(53)] }));
  await openSearch(page);
  await type(page, "tropezar");
  await expect(page.locator(verseRows)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#v-53$/);
  const top = await landingTop(page);
  await expect
    .poll(async () => Math.abs((await page.locator("#v-53").boundingBox())!.y - top), { timeout: 5000 })
    .toBeLessThanOrEqual(60);
});
