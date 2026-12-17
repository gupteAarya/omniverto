import { test, expect } from "@playwright/test";
for (const width of [768, 1366])
  test("suite popup follows the button at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /Tool Suites/ });
    await trigger.click();
    const dialog = page.locator(".suite-dialog");
    await expect(dialog).toBeVisible();
    await expect
      .poll(async () => {
        const a = (await trigger.boundingBox())!,
          b = (await dialog.boundingBox())!;
        return (
          Math.abs(b.y - a.y - a.height - 10) +
          Math.abs(b.x + b.width - a.x - a.width)
        );
      })
      .toBeLessThan(2);
    expect((await dialog.boundingBox())!.height).toBeLessThan(520);
    await page.screenshot({ path: test.info().outputPath("popup.png") });
    await page.mouse.click(6, 400);
    await expect(dialog).toBeHidden();
  });
test("bookmarks hover leaves focus alone and stays open across the gap", async ({
  page,
}) => {
  await page.goto("/");
  const prompt = page.getByLabel("File instructions");
  await prompt.focus();
  const trigger = page.getByRole("button", { name: "Bookmarks", exact: true });
  const popup = page.getByRole("dialog", { name: "Bookmarks" });
  await trigger.hover();
  await expect(popup).toBeVisible();
  await expect(prompt).toBeFocused();
  await popup.hover();
  await page.waitForTimeout(350);
  await expect(popup).toBeVisible();
  await page.mouse.move(900, 120);
  await expect(popup).toBeHidden();
});
test("hover keeps the quick suggestion glass and position stable", async ({
  page,
}) => {
  await page.goto("/");
  const item = page.locator(".quick-tools button").first();
  const style = () =>
    item.evaluate((el) => {
      const s = getComputedStyle(el);
      return [
        s.backgroundImage,
        s.backdropFilter,
        s.transform,
        el.getBoundingClientRect().top,
      ];
    });
  await item.evaluate(async (el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}),
  );
  const before = await style();
  await item.hover();
  await page.waitForTimeout(300);
  expect(await style()).toEqual(before);
});
