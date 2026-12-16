import { expect, test } from "@playwright/test";

test("bookmarks preserve a configured workflow and can be removed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.locator('[data-tool="resize"]').click();
  await page.getByLabel("Width (px)").fill("456");
  await page.getByRole("button", { name: "Bookmark tool" }).click();
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("option", { name: "Rotate image", exact: true }).click();
  await page.getByRole("button", { name: "Bookmark steps" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await expect(page.locator(".bookmark-row")).toHaveCount(2);
  await page.locator(".bookmark-open").nth(1).click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("456");
  await expect(page.locator(".step-map .step")).toHaveCount(2);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await page.getByRole("button", { name: "Add a tool", exact: true }).click();
  await page.getByLabel("Find a tool to bookmark").fill("compress image");
  await page
    .getByRole("option", { name: "Compress image", exact: true })
    .click();
  await expect(page.locator(".bookmark-row")).toHaveCount(3);
  await page.getByRole("button", { name: /Remove Compress/ }).click();
  await expect(page.locator(".bookmark-row")).toHaveCount(2);
});

test("bookmarks open as a popover on desktop and a page on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Bookmarks", exact: true });
  await trigger.click();
  await expect(page.getByRole("dialog", { name: "Bookmarks" })).toBeVisible();
  await expect(page.locator(".home-tools")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Bookmarks" })).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.setViewportSize({ width: 375, height: 800 });
  await trigger.click();
  await expect(page.locator(".bookmarks-page h1")).toHaveText("Bookmarks");
  await expect(page.getByRole("dialog", { name: "Bookmarks" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close bookmarks" }).click();
  await expect(page.locator(".home-tools")).toBeVisible();
});
