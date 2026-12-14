import { test, expect } from "@playwright/test";
for (const width of [320, 1280]) {
  test("library and device controls fit at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() =>
      Object.defineProperty(window, "LanguageModel", {
        value: { availability: async () => "available" },
      }),
    );
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    for (const name of ["Recents", "Settings", "On device", "Bookmarks"]) {
      if (name === "Bookmarks") await button("Home").click();
      await button(name).click();
      const panel = page.locator(
        name === "On device"
          ? ".device-panel"
          : name === "Bookmarks"
            ? ".bookmarks-page"
            : ".library-page",
      );
      await expect(panel).toBeVisible();
      await page.screenshot({ path: test.info().outputPath(name + ".png") });
      expect(
        await panel.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      if (name === "On device") {
        const ai = page.getByRole("switch", { name: "Use Chrome’s local AI" });
        await expect(ai).toBeEnabled();
        await ai.uncheck();
        await button("Close").click();
        await expect(
          page.getByRole("switch", { name: "On-device AI" }),
        ).not.toBeChecked();
      }
    }
    await button("Close bookmarks").click();
    const dataTransfer = await page.evaluateHandle(() => {
      const data = new DataTransfer();
      data.items.add(new File(["a"], "a.txt"));
      return data;
    });
    await page.dispatchEvent("main", "dragenter", { dataTransfer });
    await expect(page.locator(".drop-prompt .paper-folder")).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("drop.png") });
    await page.dispatchEvent("main", "dragleave", { dataTransfer });
    await expect(page.locator(".drop-prompt")).toBeHidden();
  });
}
