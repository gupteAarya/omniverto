import { catalog } from "../src/tools";
import { test, expect } from "@playwright/test";
for (const [width, height, columns] of [
  [390, 844, 1],
  [768, 1024, 2],
  [1024, 768, 3],
  [1440, 900, 4],
  [320, 568, 1],
]) {
  test("Paper Studio fits both grids at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const screen of ["home", "tools"]) {
      if (screen === "tools")
        await page
          .getByRole("button", { name: "All tools", exact: true })
          .click();
      const cards = page.locator(".directory .tile");
      await expect(cards.locator(".art[data-motion]")).toHaveCount(
        catalog.length,
      );
      await page.screenshot({ path: test.info().outputPath(screen + ".png") });
      expect(
        await page
          .locator(".directory .grid")
          .first()
          .evaluate(
            (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
          ),
      ).toBe(columns);
      expect(
        await cards.evaluateAll((items) =>
          items
            .filter(
              (el) =>
                el.scrollWidth > el.clientWidth + 1 ||
                el.getBoundingClientRect().right > innerWidth,
            )
            .map((el) => el.getAttribute("data-tool")),
        ),
      ).toEqual([]);
    }
  });
}

test("paper folds on hover and returns to rest with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  const photo = page.locator('[data-tool="compress"] .object');
  await page.locator('[data-tool="compress"]').hover();
  await expect(photo).toHaveCSS("transform", /matrix\(0\.63,/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(photo).toHaveCSS("transform", "none");
});

test("each non-image tool renders its own paper illustration with motion optional", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  const scenes = page.locator('.directory .paper-scene[aria-hidden="true"]');
  await expect(scenes).toHaveCount(catalog.length - 14);
  await expect
    .poll(() =>
      scenes.locator("use").evaluateAll((parts) =>
        parts
          .filter((part) => !(part as SVGUseElement).getBBox().width)
          .map((part) => part.getAttribute("href"))
          .slice(0, 4),
      ),
    )
    .toEqual([]);
  expect(
    await scenes.evaluateAll((items) => {
      const seen = new Map<string, string>();
      const duplicates: string[][] = [];
      for (const item of items) {
        const tool = item.getAttribute("data-motion")!;
        const prior = seen.get(item.innerHTML);
        if (prior) duplicates.push([prior, tool]);
        seen.set(item.innerHTML, tool);
      }
      return duplicates;
    }),
  ).toEqual([]);
  await page.getByRole("button", { name: "PDFs", exact: true }).click();
  const merge = page.locator('[data-tool="merge"]');
  await merge.hover();
  const layer = merge.locator("use[style]").first();
  await expect(layer).toHaveCSS("transform", "none");
  await page.screenshot({ path: test.info().outputPath("pdfs.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(layer).not.toHaveCSS("transform", "none");
  await page.mouse.move(0, 0);
  await expect(layer).toHaveCSS("transform", "none");
});

test("card examples show tool-specific text and code", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("All tools").click();
  for (const [group, examples] of [
    ["Text", { textCase: "Aa", extractEmails: "@" }],
    ["Developer", { jsonTypes: "TS", jsonPointer: "/id" }],
  ] as const) {
    await button(group).click();
    for (const [id, sample] of Object.entries(examples)) {
      await expect(
        page.locator('[data-tool="' + id + '"] .concept-art text').first(),
      ).toHaveText(sample);
    }
    await page.screenshot({ path: info.outputPath(group + ".png") });
    await button("All").click();
  }
});
