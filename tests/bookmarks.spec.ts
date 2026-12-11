import { expect, test } from "@playwright/test";

test("bookmarks preserve a configured workflow and can be removed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.locator('[data-tool="resize"]').click();
  await page.getByLabel("Width (px)").fill("456");
  await page.getByRole("button", { name: "Bookmark tool" }).click();
  await page.getByLabel("Add step").selectOption("rotate");
  await page.getByRole("button", { name: "Bookmark workflow" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await expect(page.locator(".bookmark-row")).toHaveCount(2);
  await page.locator(".bookmark-open").nth(1).click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("456");
  await expect(page.locator(".workflow .step")).toHaveCount(2);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await page.getByLabel("Add a bookmarked tool").selectOption("compress");
  await expect(page.locator(".bookmark-row")).toHaveCount(3);
  await page.getByRole("button", { name: /Remove Compress/ }).click();
  await expect(page.locator(".bookmark-row")).toHaveCount(2);
});
