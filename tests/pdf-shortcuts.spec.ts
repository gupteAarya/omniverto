import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { parsePdfPages, formatPdfPages } from "../src/pdf-selection";

async function document(name: string, widths: number[]) {
  const pdf = await PDFDocument.create();
  for (const [index, width] of widths.entries()) {
    const height = Math.round(width * 1.4);
    const page = pdf.addPage([width, height]);
    page.drawText(name + " " + (index + 1), {
      x: width * 0.08,
      y: height * 0.9,
      size: width * 0.06,
    });
  }
  return {
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  };
}
const quick = (page: Page) => page.getByRole("group", { name: "Quick tools" });
const editor = (page: Page) =>
  page.getByRole("region", { name: "File editor" });
const widths = async (bytes: Uint8Array) =>
  (await PDFDocument.load(bytes)).getPages().map((page) => page.getWidth());

test("page ranges preserve selection order, deduplicate pages and reject invalid bounds", () => {
  expect(parsePdfPages("3, 1-2, 3", 4)).toEqual([3, 1, 2]);
  expect(parsePdfPages("all", 4)).toEqual([1, 2, 3, 4]);
  expect(formatPdfPages([3, 1, 2], 4)).toBe("3,1-2");
  for (const invalid of ["", "0", "4-2", "5", "1,a"])
    expect(() => parsePdfPages(invalid, 4)).toThrow();
});

test("Home displays the merge sequence and directly downloads the reordered PDFs", async ({
  page,
}) => {
  await page.goto("/");
  const files = [
    await document("First.pdf", [101, 102]),
    await document("Second.pdf", [201]),
  ];
  await page.locator("input[type=file]").setInputFiles(files);
  const sequence = page.getByRole("list", {
    name: "Merge order before download",
  });
  await expect(sequence.locator("li")).toHaveText([
    "1. First.pdf",
    "2. Second.pdf",
  ]);
  const direct = quick(page).getByRole("button", {
    name: /Merge 2 PDFs · 3 pages · PDF · Download merged PDF/,
  });
  await expect(direct).toBeEnabled();
  await page
    .getByRole("button", { name: "Move file earlier", exact: true })
    .click();
  await expect(sequence.locator("li")).toHaveText([
    "1. Second.pdf",
    "2. First.pdf",
  ]);
  const pending = page.waitForEvent("download");
  await direct.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("merged.pdf");
  expect(await widths(readFileSync(await download.path()))).toEqual([
    201, 101, 102,
  ]);
  await expect(page.locator(".quick-receipt")).toContainText(
    "3 pages in order · verified",
  );
  await expect(page.locator(".attachment-chip")).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await quick(page)
    .getByRole("button", { name: "Edit merge file order" })
    .click();
  const studio = editor(page);
  await expect(
    studio.getByRole("heading", { name: "Merge PDF", exact: true }),
  ).toBeVisible();
  const list = studio.locator(".pdf-merge-list");
  await expect(list.locator("li").first()).toContainText("Second.pdf");
  await studio.getByRole("button", { name: "Move First.pdf earlier" }).click();
  await expect(list.locator("li").first()).toContainText("First.pdf");
  const reordered = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download merged PDF", exact: true })
    .click();
  expect(await widths(readFileSync(await (await reordered).path()))).toEqual([
    101, 102, 201,
  ]);
  await expect(studio.locator(".studio-download-receipt")).toContainText(
    "verified",
  );
  await expect(studio.locator(".source-row")).toContainText("Second.pdf");
});

test("split all pages from Home, then choose thumbnails and download only the selected pages", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .setInputFiles(await document("Course.pdf", [101, 102, 103, 104]));
  const split = quick(page).getByRole("button", {
    name: /Split PDF · All 4 pages · ZIP · Download ZIP/,
  });
  await expect(split).toBeEnabled();
  const pending = page.waitForEvent("download");
  await split.click();
  const download = await pending;
  const all = unzipSync(readFileSync(await download.path()));
  expect(Object.keys(all)).toEqual([
    "files/Course-1.pdf",
    "files/Course-2.pdf",
    "files/Course-3.pdf",
    "files/Course-4.pdf",
  ]);
  for (const [index, bytes] of Object.values(all).entries())
    expect(await widths(bytes)).toEqual([101 + index]);
  await expect(page.locator(".quick-receipt")).toContainText(
    "4 selected pages (ZIP) · verified",
  );
  await quick(page)
    .getByRole("button", { name: "Choose pages to split" })
    .click();
  const studio = editor(page);
  const pages = studio.getByRole("group", { name: "Select PDF pages" });
  await expect(
    pages.getByRole("button", { name: "Page 3", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(pages.locator("img")).toHaveCount(4);
  await studio.getByRole("button", { name: "Clear selection" }).click();
  await expect(
    studio.getByRole("button", { name: "Download pages", exact: true }),
  ).toBeDisabled();
  await pages.getByRole("button", { name: "Page 3", exact: true }).click();
  await pages.getByRole("button", { name: "Page 1", exact: true }).click();
  const range = studio.getByLabel("Pages (all or 1,3-5)");
  await expect(range).toHaveValue("3,1");
  await expect(studio.getByText("2 separate PDFs · ZIP")).toBeVisible();
  await expect(studio.locator(".pdf-page-view img")).toHaveAttribute(
    "alt",
    "Course.pdf, page 1",
  );
  await expect
    .poll(() =>
      studio
        .locator(".pdf-page-view img")
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.screenshot({
    path: test.info().outputPath("split-desktop.png"),
    animations: "disabled",
  });
  const chosen = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download ZIP", exact: true })
    .click();
  const outputs = unzipSync(readFileSync(await (await chosen).path()));
  expect(Object.keys(outputs)).toEqual([
    "files/Course-3.pdf",
    "files/Course-1.pdf",
  ]);
  expect(await widths(outputs["files/Course-3.pdf"])).toEqual([103]);
  expect(await widths(outputs["files/Course-1.pdf"])).toEqual([101]);
  await expect(studio.locator(".source-row")).toContainText("Course.pdf");
  await expect(range).toHaveValue("3,1");
  await range.fill("4");
  const single = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  const file = await single;
  expect(file.suggestedFilename()).toBe("Course-4.pdf");
  expect(await widths(readFileSync(await file.path()))).toEqual([104]);
  await expect(studio.locator(".studio-download-receipt")).toContainText(
    "1 selected page · verified",
  );
});

test("batch split validates the range against every file and preserves all sources", async ({
  page,
}) => {
  await page.goto("/tools/split-pdf/");
  await page
    .locator("input[type=file]")
    .setInputFiles([
      await document("Long.pdf", [101, 102, 103]),
      await document("Short.pdf", [201, 202]),
    ]);
  const studio = editor(page);
  const range = studio.getByLabel("Pages (all or 1,3-5)");
  await expect(studio.getByText("5 separate PDFs · ZIP")).toBeVisible();
  await range.fill("3");
  await expect(studio.getByText("Choose pages between 1 and 2.")).toBeVisible();
  await expect(
    studio.getByRole("button", { name: "Download pages", exact: true }),
  ).toBeDisabled();
  await range.fill("2");
  const pending = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download ZIP", exact: true })
    .click();
  const files = unzipSync(readFileSync(await (await pending).path()));
  expect(await widths(files["files/Long-2.pdf"])).toEqual([102]);
  expect(await widths(files["files/Short-2.pdf"])).toEqual([202]);
  await expect(studio.locator(".source-row")).toContainText("Long.pdf");
  await expect(studio.locator(".source-row")).toContainText("Short.pdf");
});

test("PDF shortcuts and merge order fit on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .setInputFiles([
      await document("A.pdf", [100]),
      await document("B.pdf", [200, 300]),
    ]);
  await expect(
    quick(page).getByRole("button", { name: /Merge 2 PDFs · 3 pages/ }),
  ).toBeInViewport({ ratio: 0.99 });
  await expect(
    quick(page).getByRole("button", { name: "Edit merge file order" }),
  ).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator("#home-merge-order")).toBeInViewport({
    ratio: 0.99,
  });
  await page.screenshot({ path: test.info().outputPath("pdf-home.png") });
  await quick(page)
    .getByRole("button", { name: "Edit merge file order" })
    .click();
  await expect(
    editor(page).getByRole("button", {
      name: "Download merged PDF",
      exact: true,
    }),
  ).toBeInViewport({ ratio: 0.99 });
  await expect(
    editor(page).getByRole("button", { name: "Move B.pdf earlier" }),
  ).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("merge-mobile.png") });
});

test("desktop drag reordering survives removal and adding a replacement PDF", async ({
  page,
}) => {
  await page.goto("/tools/merge-pdf/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles([
    await document("A.pdf", [100]),
    await document("B.pdf", [200]),
    await document("C.pdf", [300]),
  ]);
  const studio = editor(page);
  const list = studio.locator(".pdf-merge-list");
  await expect(list.locator("li")).toHaveCount(3);
  await list
    .locator(".pdf-drag-grip")
    .last()
    .dragTo(list.locator("li").first());
  await expect(list.locator("li").first()).toContainText("C.pdf");
  await studio
    .getByRole("button", { name: "Remove A.pdf", exact: true })
    .click();
  await expect(list.locator("li")).toHaveCount(2);
  await expect(list.locator("li").first()).toContainText("C.pdf");
  await input.setInputFiles(await document("D.pdf", [400]));
  await expect(list.locator("li")).toHaveCount(3);
  await expect(list.locator("li").first()).toContainText("C.pdf");
  await expect(list.locator("li").nth(1)).toContainText("B.pdf");
  await expect(list.locator("li").last()).toContainText("D.pdf");
  await expect(
    studio.getByRole("button", { name: "Download merged PDF", exact: true }),
  ).toBeEnabled();
  await expect(studio.locator(".pdf-page-view img")).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("merge-desktop.png"),
    animations: "disabled",
  });
  const pending = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download merged PDF", exact: true })
    .click();
  expect(await widths(readFileSync(await (await pending).path()))).toEqual([
    300, 200, 400,
  ]);
});

test("later page thumbnails can be selected and previewed on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/tools/split-pdf/");
  await page.locator("input[type=file]").setInputFiles(
    await document(
      "Book.pdf",
      Array.from({ length: 14 }, (_, i) => 200 + i),
    ),
  );
  const studio = editor(page);
  await expect(studio.getByText("14 separate PDFs · ZIP")).toBeVisible();
  await expect(
    studio.getByRole("button", { name: "Download ZIP", exact: true }),
  ).toBeInViewport({ ratio: 0.99 });
  await studio.getByRole("button", { name: "Clear selection" }).click();
  await studio.getByRole("button", { name: "Next group of pages" }).click();
  const group = studio.getByRole("group", { name: "Select PDF pages" });
  await expect(group.locator("img")).toHaveCount(2);
  await group.getByRole("button", { name: "Page 14", exact: true }).click();
  await expect(studio.getByLabel("Pages (all or 1,3-5)")).toHaveValue("14");
  await studio.getByRole("button", { name: "Preview page 14" }).click();
  await expect(
    studio.getByRole("img", { name: "Book.pdf, page 14" }),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("Book-14.pdf");
  expect(await widths(readFileSync(await file.path()))).toEqual([213]);
});

test("an unreadable PDF is blocked before export and can be replaced in the same editor", async ({
  page,
}) => {
  await page.goto("/tools/merge-pdf/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles([
    await document("Valid.pdf", [100]),
    {
      name: "Broken.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF- invalid"),
    },
  ]);
  const studio = editor(page);
  await expect(studio.getByText(/Cannot read Broken.pdf/)).toBeVisible();
  await expect(
    studio.getByRole("button", { name: "Download merged PDF", exact: true }),
  ).toBeDisabled();
  await studio.getByRole("button", { name: "Remove Broken.pdf" }).click();
  await input.setInputFiles(await document("Replacement.pdf", [200]));
  await expect(
    studio.getByRole("button", { name: "Download merged PDF", exact: true }),
  ).toBeEnabled();
  const pending = page.waitForEvent("download");
  await studio
    .getByRole("button", { name: "Download merged PDF", exact: true })
    .click();
  expect(await widths(readFileSync(await (await pending).path()))).toEqual([
    100, 200,
  ]);
});

test("Verto uses the same merge order and splits its selected pages", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles([
    await document("First.pdf", [100]),
    await document("Second.pdf", [200, 210]),
  ]);
  await page.getByLabel("File instructions").fill("Merge these PDFs");
  await page.getByLabel("Plan request").click();
  const board = page.locator(".flow-board");
  await expect(board.locator(".pdf-merge-list li")).toHaveCount(2);
  await board.getByRole("button", { name: "Move Second.pdf earlier" }).click();
  await expect(board.locator(".pdf-merge-list li").first()).toContainText(
    "Second.pdf",
  );
  const merged = page.waitForEvent("download");
  await board
    .getByRole("button", { name: "Run & download", exact: true })
    .click();
  expect(await widths(readFileSync(await (await merged).path()))).toEqual([
    200, 210, 100,
  ]);
  await page.goto("/");
  await input.setInputFiles(await document("Letter.pdf", [100, 200, 300]));
  await page.getByLabel("File instructions").fill("Split PDF pages 2-3");
  await page.getByLabel("Plan request").click();
  const range = board.getByLabel("Pages (all or 1,3-5)");
  await expect(range).toHaveValue("2-3");
  await range.fill("1,3");
  const split = page.waitForEvent("download");
  await board
    .getByRole("button", { name: "Run & download", exact: true })
    .click();
  const output = unzipSync(readFileSync(await (await split).path()));
  expect(await widths(output["files/Letter-1.pdf"])).toEqual([100]);
  expect(await widths(output["files/Letter-3.pdf"])).toEqual([300]);
});
