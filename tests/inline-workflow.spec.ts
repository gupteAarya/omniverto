import { expect, test } from "@playwright/test";

test("workflows stay on the originating Home or All tools page", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("File instructions").fill("Resize to 300px");
  await page.getByLabel("Plan request").click();
  await expect(page.getByRole("region", { name: "File editor" })).toBeVisible();
  await expect(page.locator(".home-tools")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Home", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("region", { name: "File editor" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.getByLabel("Search all tools").fill("resize");
  await page.locator('[data-tool="resize"]').click();
  await expect(page.getByRole("region", { name: "File editor" })).toBeVisible();
  await expect(page.locator(".all-tools-view")).toBeHidden();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByLabel("Search all tools")).toHaveValue("resize");
  await expect(
    page.getByRole("button", { name: "All tools", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
