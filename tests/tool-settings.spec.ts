import { test, expect } from "@playwright/test";

for (const [width, height] of [
  [1470, 836],
  [1280, 720],
  [768, 1024],
  [390, 844],
  [320, 568],
]) {
  test(
    "manual preferences keep actions reachable at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      for (const home of [true, false]) {
        if (!home) {
          await page
            .getByRole("button", { name: "All tools", exact: true })
            .click();
          // The video persists across navigation and filters out image tools.
          await expect(page.locator("[data-tool=compress]")).toHaveCount(0);
          await page.getByRole("button", { name: "Remove Garden.mp4" }).click();
        }
        const id = home ? "trim" : "compress";
        await page.locator('[data-tool="' + id + '"]').click();
        const editor = page.getByRole("region", { name: "File editor" });
        await expect(editor.getByRole("heading")).toHaveText(
          home ? "Trim video" : "Compress image",
        );
        await expect(
          editor.getByRole("button", { name: "Add files" }),
        ).toBeVisible();
        // Attach after opening the tool to exercise its format warning.
        await page.locator("input[type=file]").setInputFiles({
          name: "Garden.mp4",
          mimeType: "video/mp4",
          buffer: Buffer.from("clip"),
        });
        await expect(editor.locator(".fields input").first()).toBeVisible();
        await page.screenshot({
          path: test.info().outputPath(id + width + ".png"),
        });
        const run = editor.getByRole("button", { name: "Run tool" });
        await expect(run).toBeInViewport({ ratio: 0.99, timeout: 1000 });
        if (!home) {
          await expect(run).toBeDisabled();
          await editor.getByLabel("Remove Garden.mp4").click();
          await expect(editor.getByRole("alert")).toHaveCount(0);
        }
        await run.click({ trial: true, timeout: 1500 });
        await expect(editor.getByLabel("Add step")).toBeInViewport({
          ratio: 0.99,
          timeout: 1000,
        });
        await expect(
          editor.getByRole("button", { name: "Bookmark tool" }),
        ).toBeInViewport({ ratio: 0.99, timeout: 1000 });
        await editor
          .getByRole("button", { name: "Close", exact: true })
          .click();
      }
    },
  );
}
