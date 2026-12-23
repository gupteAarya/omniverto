import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";

test("QR code exports the latest settings directly and keeps the editor open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/generate-qr-code/");
  const editor = page.getByRole("region", { name: "File editor" });
  const text = editor.getByLabel("Text or URL");
  const width = editor.getByLabel("Width (px)");
  await text.fill("https://example.com/first");
  await width.fill("256");
  const download = editor.getByRole("button", {
    name: "Download PNG",
    exact: true,
  });
  await expect(download).toBeInViewport({ ratio: 1 });
  await expect(
    editor.getByRole("button", { name: "Run tool", exact: true }),
  ).toHaveCount(0);
  const first = page.waitForEvent("download");
  await download.click();
  const result = await first;
  expect(result.suggestedFilename()).toBe("qr.png");
  const bytes = readFileSync(await result.path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([256, 256]);
  await expect(editor.locator(".studio-download-receipt")).toContainText(
    "qr.png",
  );
  await expect(text).toHaveValue("https://example.com/first");
  await expect(page.locator(".output")).toHaveCount(0);
  await text.fill("https://example.com/second");
  await width.fill("384");
  await expect(editor.locator(".studio-download-receipt")).toHaveCount(0);
  const second = page.waitForEvent("download");
  await download.click();
  const revised = readFileSync(await (await second).path());
  expect([revised.readUInt32BE(16), revised.readUInt32BE(20)]).toEqual([
    384, 384,
  ]);
  await expect(editor.locator(".studio-download-receipt")).toBeVisible();
  await expect(editor.locator(".live-proof img").first()).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("qr-download.png"),
    animations: "disabled",
  });
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await expect(page.locator(".recent-row")).toHaveCount(2);
});

test("image edits download the exact requested dimensions without a separate results screen", async ({
  page,
}) => {
  await page.goto("/tools/resize-image/");
  const png = await page.evaluate(() => {
    const image = document.createElement("canvas");
    image.width = 80;
    image.height = 60;
    return image.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "Photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  const editor = page.getByRole("region", { name: "File editor" });
  await editor.getByLabel("Width (px)").fill("160");
  const pending = page.waitForEvent("download");
  await editor
    .getByRole("button", { name: "Download PNG", exact: true })
    .click();
  const bytes = readFileSync(await (await pending).path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([160, 120]);
  await expect(editor.locator(".studio-download-receipt")).toContainText(
    "160 × 120 px · verified",
  );
  await expect(editor.locator(".source-row")).toContainText("Photo.png");
  await expect(editor.getByLabel("Width (px)")).toHaveValue("160");
  await expect(page.locator(".output")).toHaveCount(0);
  await expect(
    editor.getByRole("button", { name: "Review result", exact: true }),
  ).toBeVisible();
});

test("SVG resize verifies dimensions and reports malformed artwork in the editor", async ({
  page,
}) => {
  await page.goto("/tools/resize-image/");
  const editor = page.getByRole("region", { name: "File editor" });
  const input = page.locator("input[type=file]");
  const download = editor.getByRole("button", {
    name: "Download PNG",
    exact: true,
  });
  await input.setInputFiles({
    name: "artwork.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><circle cx="20" cy="15" r="10"/></svg>',
    ),
  });
  await editor.getByLabel("Width (px)").fill("160");
  const pending = page.waitForEvent("download");
  await download.click();
  const bytes = readFileSync(await (await pending).path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([160, 120]);
  await expect(editor.locator(".studio-download-receipt")).toContainText(
    "160 × 120 px · verified",
  );
  await page.reload();
  await input.setInputFiles({
    name: "broken.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg><broken>"),
  });
  await download.click();
  await expect(editor).toContainText("Cannot decode broken.svg");
  await expect(editor.locator(".studio-download-receipt")).toHaveCount(0);
});

test("PDF compression and multi-step plans retain the review-first action", async ({
  page,
}) => {
  await page.goto("/tools/compress-pdf/");
  const pdf = await PDFDocument.create();
  pdf.addPage([400, 500]);
  await page.locator("input[type=file]").setInputFiles({
    name: "Doc.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  const editor = page.getByRole("region", { name: "File editor" });
  await expect(
    editor.getByRole("button", { name: "Run tool", exact: true }),
  ).toBeVisible();
  await expect(editor.locator(".studio-actions .primary")).toHaveText(
    "Run tool",
  );
  await page.goto("/tools/resize-image/");
  await editor.getByRole("button", { name: "Add step" }).click();
  await page
    .getByRole("combobox", { name: "Find a tool to add" })
    .fill("Rotate image");
  await page
    .getByRole("combobox", { name: "Find a tool to add" })
    .press("Enter");
  await expect(
    editor.getByRole("button", { name: "Run all steps", exact: true }),
  ).toBeVisible();
});

for (const sample of [
  {
    id: "gradient",
    format: "PNG",
    fields: { "Width (px)": "120", "Height (px)": "60" },
  },
  { id: "barcode", format: "PNG", fields: { Value: "123456789012" } },
  {
    id: "wifi",
    format: "PNG",
    fields: { "Network name": "Local", "Network password": "example" },
  },
  {
    id: "vcard",
    format: "PNG",
    fields: { "Full name": "Alex", Email: "alex@example.test" },
  },
  {
    id: "invoice",
    format: "PDF",
    fields: {
      From: "Studio",
      "Issue date": "2026-01-01",
      "Bill to": "Alex",
      "One line per item · description | quantity | price": "Print | 2 | 99.99",
    },
  },
]) {
  test(
    sample.id + " generator downloads directly with the advertised file type",
    async ({ page }) => {
      await page.goto("/?tool=" + sample.id);
      const editor = page.getByRole("region", { name: "File editor" });
      for (const [label, value] of Object.entries(sample.fields)) {
        await editor.getByLabel(label, { exact: true }).fill(value!);
      }
      const pending = page.waitForEvent("download");
      await editor
        .getByRole("button", { name: "Download " + sample.format, exact: true })
        .click();
      const result = await pending;
      const bytes = readFileSync(await result.path());
      if (sample.format === "PDF")
        expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
      else expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
      await expect(editor.locator(".studio-download-receipt")).toBeVisible();
      await expect(editor.locator(".output")).toHaveCount(0);
    },
  );
}
