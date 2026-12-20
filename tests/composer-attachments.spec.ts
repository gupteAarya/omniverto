import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("attachments expand the composer and show an enlarged image preview", async ({
  page,
}) => {
  await page.goto("/");
  const dock = page.locator(".dock");
  const height = await dock.evaluate((form) => form.offsetHeight);
  const file = {
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1sAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  await page.locator("input[type=file]").setInputFiles(file);
  const chip = page.getByRole("button", { name: "Preview photo.png" });
  await expect(chip.locator("img")).toBeVisible();
  await expect
    .poll(() => dock.evaluate((form) => form.offsetHeight))
    .toBeGreaterThan(height);
  await expect(dock).not.toHaveClass(/composer-resizing/);
  await chip.hover();
  const preview = page.locator(".attachment-preview");
  await expect(preview.locator("img")).toBeVisible();
  await expect(preview).toContainText("photo.png");
  expect((await preview.locator("img").boundingBox())!.width).toBeGreaterThan(
    (await chip.locator(".attachment-thumb").boundingBox())!.width,
  );
  await page.getByRole("button", { name: "Remove file", exact: true }).click();
  await expect(chip).toHaveCount(0);
  await expect(preview).toHaveCount(0);
  await expect
    .poll(() => dock.evaluate((form) => form.offsetHeight))
    .toBe(height);
});

test("PDF thumbnails and keyboard previews work with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto("/");
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Local thumbnail");
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  const chip = page.getByRole("button", { name: "Preview sample.pdf" });
  await expect(chip.locator("img")).toBeVisible();
  await page.getByRole("button", { name: "Add files" }).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(chip).toBeFocused();
  await expect(page.locator(".attachment-preview img")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".attachment-preview")).toHaveCount(0);
  await expect(page.locator(".dock")).not.toHaveClass(/composer-resizing/);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Preview PDF" }),
  ).toBeVisible();
});

test("dragging files shows a branded target and dropping attaches the batch", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "View all tools" }).click();
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    for (const name of ["one.txt", "two.txt"])
      data.items.add(new File(["sample"], name, { type: "text/plain" }));
    return data;
  });
  await page.dispatchEvent("main", "dragenter", { dataTransfer });
  await expect(page.getByText("Drop to add files")).toBeVisible();
  await page.dispatchEvent("main", "dragleave", { dataTransfer });
  await expect(page.getByText("Drop to add files")).toBeHidden();
  await page.dispatchEvent("main", "dragover", { dataTransfer });
  await page.dispatchEvent("main", "drop", { dataTransfer });
  // All tools keeps its own file list and filters the directory after drops.
  const selected = page.getByRole("group", { name: "Selected files" });
  await expect(
    selected.getByRole("button", { name: "Remove one.txt" }),
  ).toBeVisible();
  await expect(
    selected.getByRole("button", { name: "Remove two.txt" }),
  ).toBeVisible();
  await expect(page.getByText("Drop to add files")).toBeHidden();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(".attachment-chip")).toHaveCount(2);
  await expect(page.locator(".dock")).toHaveCSS("filter", "none");
});
