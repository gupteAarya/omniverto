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
      await expect(cards.locator(".art[data-motion]")).toHaveCount(62);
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
