import { expect, test } from "@playwright/test";

const marked = (page: import("@playwright/test").Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-marked]")].map((element) => element.id).filter(Boolean),
  );

test("a verse range marks every verse of the range, then fades", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/biblia/juan/6#v-26-29");
  await expect.poll(() => marked(page)).toEqual(["v-26", "v-27", "v-28", "v-29"]);
  const top = await page.locator("#v-26").evaluate((element) => element.getBoundingClientRect().top);
  expect(top).toBeGreaterThan(40);
  expect(top).toBeLessThan(260);
  await expect.poll(() => marked(page), { timeout: 6000 }).toEqual([]);
});

test("one verse still marks only that verse", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/biblia/mateo/16#v-18");
  await expect.poll(() => marked(page)).toEqual(["v-18"]);
});

test("a whole chapter marks nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/biblia/juan/6");
  await page.waitForTimeout(400);
  expect(await marked(page)).toEqual([]);
});

test("a range in the same chapter replaces the previous mark on hash change", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/bible/john/6#v-53");
  await expect.poll(() => marked(page)).toEqual(["v-53"]);
  await page.evaluate(() => {
    location.hash = "#v-35-36";
  });
  await expect.poll(() => marked(page)).toEqual(["v-35", "v-36"]);
});
