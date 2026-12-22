import { test, expect } from "@playwright/test";

for (const width of [320, 768, 885, 1440]) {
  test(`shared visual system keeps navigation and tools usable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?welcome");
    await expect(page.getByLabel("Find a tool")).toBeInViewport();
    await expect(page.locator("#verto")).toHaveCSS(
      "background-color",
      "rgb(35, 35, 38)",
    );
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: test.info().outputPath("landing.png"),
      fullPage: true,
    });
    await page
      .locator(".hero")
      .getByRole("link", { name: "Open Omniverto" })
      .click();
    const brand = page.locator(".brand-accent");
    const brandColor = () =>
      brand.evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    const original = await brandColor();
    await expect(page.getByLabel("File instructions")).toBeVisible();
    await expect(page.locator(".home-overlay h1")).toHaveCSS(
      "font-weight",
      "800",
    );
    if (width === 885) {
      const headline = page.locator(".home-overlay h1");
      expect(
        await headline.evaluate((el) =>
          parseFloat(getComputedStyle(el).fontSize),
        ),
      ).toBeGreaterThan(46);
      expect(
        await headline.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
    await expect(page.locator(".home-tools .tile strong").first()).toHaveCSS(
      "font-weight",
      "800",
    );
    await page.screenshot({ path: test.info().outputPath("home.png") });
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    await expect(page.getByLabel("Search all tools")).toBeInViewport();
    await expect(page.locator(".catalog-heading h1")).toHaveCSS(
      "font-weight",
      "800",
    );
    const tile = page.locator(".all-tools-directory .tile").first();
    await expect(tile.locator("strong")).toHaveCSS("font-weight", "800");
    await expect(tile).toHaveCSS("background-color", "rgb(255, 255, 255)");
    expect(
      await page
        .locator(".all-tools-directory")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: test.info().outputPath("directory.png") });
    await page.getByRole("button", { name: /Tool Suites/ }).click();
    await page.getByRole("button", { name: "Use Developer" }).click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "developer",
    );
    expect(await brandColor()).toBe(original);
    await expect(
      page.locator(".catalog-filters button[aria-pressed=true]"),
    ).toHaveCSS("background-color", "rgb(105, 227, 202)");
    await page.getByLabel("Search all tools").fill("Resize image");
    await page.getByRole("link", { name: "Resize image", exact: true }).click();
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "File editor" })
        .locator(".studio-actions"),
    ).toBeInViewport();
    await page.screenshot({ path: test.info().outputPath("editor.png") });
  });
}
