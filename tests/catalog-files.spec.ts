import { test, expect } from "@playwright/test";
import { catalog } from "../src/tools";
import { fileToolFilter } from "../src/quick-tools";

test("file matching handles paired inputs and mixed batches", () => {
  const matches = (...names: string[]) =>
    fileToolFilter(names.map((name) => new File([], name)));
  expect(matches("a.mp4", "b.mp3")("vMix")).toBe(true);
  expect(matches("a.mp4", "b.mp3")("trim")).toBe(false);
  expect(matches("a.srt", "b.mov")("vSub")).toBe(true);
  expect(matches("a.pdf", "b.png")("compress")).toBe(true);
  expect(matches("a.pdf", "b.png")("crop")).toBe(false);
  expect(matches("a.unknown")("zip")).toBe(true);
  expect(matches("a.unknown")("qr")).toBe(false);
});

for (const width of [360, 1280])
  test(
    "All tools stays open and filters dropped, pasted and picked files at " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const nav = page.getByRole("button", { name: "All tools", exact: true });
      await nav.click();
      const cards = page.locator(".all-tools-directory .tile");
      await expect(cards).toHaveCount(catalog.length);
      await page.evaluate(() => {
        const dt = new DataTransfer();
        dt.items.add(new File(["test"], "report.PDF"));
        window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
      });
      await expect(nav).toHaveAttribute("aria-current", "page");
      await expect(page.locator("[data-tool=pdfCompress]")).toHaveCount(1);
      await expect(
        page.locator("[data-tool=merge],[data-tool=crop],[data-tool=trim]"),
      ).toHaveCount(0);
      await expect(page.locator(".catalog-heading [role=status]")).toHaveText(
        (await cards.count()) + " compatible tools",
      );
      await page.evaluate(() => {
        const dt = new DataTransfer();
        dt.items.add(new File(["test"], "second.pdf"));
        window.dispatchEvent(
          new ClipboardEvent("paste", { clipboardData: dt }),
        );
      });
      await expect(page.locator("[data-tool=merge]")).toHaveCount(1);
      await page.getByRole("button", { name: "Clear files" }).click();
      await expect(cards).toHaveCount(catalog.length);
      const [picker] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: "Add files" }).click(),
      ]);
      await picker.setFiles({
        name: "photo.png",
        mimeType: "image/png",
        buffer: Buffer.from("x"),
      });
      await page.getByLabel("Search all tools").fill("crop");
      await expect(cards).toHaveCount(1);
      await expect(cards).toHaveAttribute("data-tool", "crop");
      await page.getByRole("button", { name: "Remove photo.png" }).click();
      await expect(page.getByLabel("Search all tools")).toHaveValue("crop");
      await expect(page.locator("[data-tool=vCrop]")).toHaveCount(1);
      expect(
        await page
          .locator(".all-tools-header")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    },
  );
