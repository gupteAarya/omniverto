import { expect, test } from "@playwright/test";

test("support links open safely from the footer, workspace shortcuts and settings", async ({
  page,
}) => {
  const destination = "https://buymeacoffee.com/gupteaarya";
  const requests: string[] = [];
  await page.route("https://buymeacoffee.com/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  const support = page.getByRole("link", {
    name: "Support Omniverto",
    exact: true,
  });
  async function checkLink() {
    await expect(support).toBeVisible();
    await expect(support).toHaveAttribute("href", destination);
    await expect(support).toHaveAttribute("target", "_blank");
    await expect(support).toHaveAttribute("rel", "noopener noreferrer");
  }
  await page.goto("/?welcome");
  await expect(page.locator("footer").getByRole("link")).toHaveCount(3);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    await checkLink();
    await support.scrollIntoViewIfNeeded();
    await expect(support).toBeInViewport({ ratio: 0.99 });
    await expect(
      page.locator("footer").evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).resolves.toBe(true);
    await page.locator("footer").screenshot({
      path: test.info().outputPath("footer-" + width + ".png"),
      animations: "disabled",
    });
  }
  await page.goto("/?workspace");
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await expect(support).toHaveCount(0);
  const coffee = page.getByRole("link", {
    name: "Support Omniverto on Buy Me a Coffee",
  });
  await expect(coffee).toHaveAttribute("href", destination);
  await expect(coffee).toHaveAttribute("rel", "noopener noreferrer");
  await expect(coffee).toHaveAttribute("title", "Support Omniverto");
  const extension = page.getByRole("button", { name: "Chrome extension" });
  for (const width of [320, 390, 396, 600, 601, 801, 940, 1000, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    await expect(coffee).toBeInViewport({ ratio: 0.99 });
    await expect(extension).toBeInViewport({ ratio: 0.99 });
    const cup = (await coffee.boundingBox())!;
    const puzzle = (await extension.boundingBox())!;
    expect(cup.width).toBeGreaterThanOrEqual(44);
    expect(Math.abs(cup.y - puzzle.y)).toBeLessThan(1);
    expect(Math.round(puzzle.x - cup.x - cup.width)).toBe(8);
    for (const selector of [".bookmarks-shortcut", ".drop-hint"]) {
      const box = await page.locator(selector).boundingBox();
      if (box && box.y + box.height > cup.y)
        expect(box.x + box.width).toBeLessThan(cup.x);
    }
    if ([320, 390, 1280].includes(width))
      await page.screenshot({
        clip: { x: 0, y: 690, width, height: 90 },
        path: test.info().outputPath("shortcuts-" + width + ".png"),
      });
  }
  await settings.click();
  await checkLink();
  await support.scrollIntoViewIfNeeded();
  await page.locator(".library-page").screenshot({
    path: test.info().outputPath("settings.png"),
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Recents" }).click();
  await expect(support).toHaveCount(0);
  expect(requests).toEqual([]);
});
