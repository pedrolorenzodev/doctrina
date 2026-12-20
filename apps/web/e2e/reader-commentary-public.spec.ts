import { expect, test } from "@playwright/test";

test("the public build has no commentary: no marks in the reader and nothing in the chapter payload", async ({
  page,
  request,
}) => {
  await page.goto("/es/biblia/mateo/16");
  await expect(page.locator("[data-chapter-text]").first()).toBeVisible();
  await expect(page.locator("[data-commentary-mark], [data-commentary-line], [data-commentary-body]")).toHaveCount(0);
  const chapter = (await (await request.get("/api/bible/es/Matt/16")).json()) as { commentary: unknown };
  expect(chapter.commentary).toBeNull();
});
