import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { step } from "../src/tools";
import {
  quickPreset,
  recentOutputs,
  repeatPlans,
  reuseIssue,
} from "../src/quick-tools";
import { reusableStep } from "../src/reuse";

const image = new File([], "a.png", { type: "image/png" });
const pdf = new File([], "b.pdf", { type: "application/pdf" });
const upload = (page: Page) => page.locator("input[type=file]");
const again = (page: Page) => page.getByRole("button", { name: /^Use again/ });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Use again" });
async function png(page: Page, name: string, colour = "red") {
  const base64 = await page.evaluate((fill) => {
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 480, 240);
    return canvas.toDataURL().split(",")[1];
  }, colour);
  return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

test("reuse ranks whole plans by suite, preserves repeated steps and filters mismatches", () => {
  expect(reuseIssue([image], [step("resize"), step("combine")])).toContain(
    "at least two",
  );
  expect(
    reuseIssue([image, image], [step("combine"), step("collage")]),
  ).toContain("at least two");
  expect(reuseIssue([pdf], [step("split"), step("merge")])).toBeUndefined();
  const resize = step("resize", { width: "128" });
  const rotation = step("rotate");
  const history = recentOutputs(
    [image],
    [rotation, resize, rotation],
    [image, image],
  );
  const bookmarks = [
    { name: "Convert", steps: [step("convert")] },
    { name: "Invalid", steps: [resize, step("pdfCrop")] },
  ];
  const suggestions = repeatPlans([image], bookmarks, history, [
    "resize",
    "convert",
  ]);
  expect(suggestions).toEqual([
    { saved: false, steps: [rotation, resize, rotation] },
    { saved: true, steps: [step("convert")] },
  ]);
  expect(repeatPlans([pdf], bookmarks, history, [])).toEqual([]);
  expect(reuseIssue([pdf], [step("merge")])).toContain("at least two");
  expect(reuseIssue([pdf, pdf], [step("merge")])).toBeUndefined();
});

test("private fields and file-specific choices never enter repeat settings", () => {
  const privateSteps = [
    step("sign", { text: "Jane Example", page: "7", position: "Top left" }),
    step("watermark", { text: "Confidential", leftPct: "62" }),
    step("secureZip", { password: "secret" }),
    step("crop", { width: "321", x: "23" }),
    step("redact", { width: "321", x: "23" }),
    step("trim", { start: "18", end: "20" }),
    step("merge", { inputOrder: "2,1" }),
    step("fill", { values: '{"name":"Jane"}' }),
    step("split", { pages: "1-3" }),
    step("qr", { text: "private" }),
    step("jsonFormat", { data: "private" }),
  ];
  const history = recentOutputs([image], privateSteps, [image]);
  expect(history[0].run.steps).toEqual(privateSteps.map((s) => step(s.id)));
  expect(quickPreset("crop", [image], history).previous).toBe(false);
  expect(
    reusableStep(step("watermark", { text: "private", opacity: "66" })).p
      .opacity,
  ).toBe("66");
});

test("saved Verto steps resize and convert a new batch after reload and only zip the new files", async ({
  page,
}) => {
  await page.goto("/?workspace");
  await upload(page).setInputFiles(await png(page, "private-original.png"));
  await page
    .getByLabel("File instructions")
    .fill("Resize to 360px, convert to JPG and zip");
  await page.getByLabel("Plan request").click();
  await page
    .getByRole("button", { name: "Run all steps", exact: true })
    .click();
  await page.getByRole("button", { name: "Save steps", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("omniverto.bookmarks")),
  ).not.toContain("private-original");
  await page.reload();
  await upload(page).setInputFiles([
    await png(page, "one.png", "blue"),
    await png(page, "two.png", "green"),
  ]);
  await again(page).click();
  await expect(dialog(page).locator("section")).toHaveCount(1);
  await expect(dialog(page)).toContainText("Bookmark");
  await expect(dialog(page)).toContainText("360");
  await expect(dialog(page)).toContainText("JPG");
  await page.screenshot({
    path: test.info().outputPath("reuse.png"),
    animations: "disabled",
  });
  const pending = page.waitForEvent("download");
  await dialog(page).getByRole("button", { name: "Run & download" }).click();
  const zip = unzipSync(readFileSync(await (await pending).path()));
  await expect(
    page.getByRole("button", { name: "Bookmarked", exact: true }),
  ).toBeDisabled();
  expect(Object.keys(zip)).toEqual(["files/one.jpg", "files/two.jpg"]);
  for (const [name, bytes] of Object.entries(zip)) {
    expect([...bytes.slice(0, 2)]).toEqual([255, 216]);
    const result = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)]));
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return [bitmap.width, bitmap.height, r < 5, b > g];
    }, Array.from(bytes));
    expect(result).toEqual([360, 180, true, name.includes("one")]);
  }
});

test("mobile Recents can save a one-off setting for All tools and clearing the list removes only recent suggestions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/?workspace");
  await upload(page).setInputFiles(await png(page, "mobile.png"));
  await page.getByRole("button", { name: "Download JPG", exact: true }).click();
  await expect(again(page)).toBeInViewport();
  await page.screenshot({
    path: test.info().outputPath("home.png"),
    animations: "disabled",
  });
  await again(page).click();
  await expect(dialog(page)).toContainText("Recent · this tab");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Resize PNG and download/ }).click();
  await expect(again(page).locator("b")).toHaveText("2");
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await page.getByRole("button", { name: /Bookmark steps for .*jpg/ }).click();
  await page.getByRole("button", { name: "Clear list" }).click();
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await again(page).click();
  await expect(dialog(page)).toContainText("Bookmark");
  await expect(dialog(page).locator("section")).toHaveCount(1);
  await page.screenshot({
    path: test.info().outputPath("mobile.png"),
    animations: "disabled",
  });
});

test("legacy bookmarks drop sensitive settings, explain incompatible files and pause for a fresh crop", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "omniverto.bookmarks",
      JSON.stringify([
        { name: "Crop", steps: [{ id: "crop", p: { width: "312", x: "15" } }] },
        {
          name: "Sign",
          steps: [{ id: "sign", p: { text: "Jane Example", page: "6" } }],
        },
      ]),
    ),
  );
  await page.goto("/?workspace");
  await upload(page).setInputFiles(await png(page, "fresh.png"));
  const stored = await page.evaluate(() =>
    localStorage.getItem("omniverto.bookmarks"),
  );
  expect(stored).not.toMatch(/Jane Example|312/);
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await expect(page.locator(".bookmark-open").last()).toContainText(
    "can’t process image files",
  );
  await page.keyboard.press("Escape");
  await again(page).click();
  await expect(dialog(page).locator("section")).toHaveCount(1);
  await expect(dialog(page)).toContainText("Choose a new crop area");
  await dialog(page).getByRole("button", { name: "Review settings" }).click();
  await page.locator(".studio-actions .primary").click();
  await expect(page.locator(".visual-dialog")).toContainText(
    "Choose a new crop area",
  );
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator(".studio-main")).toBeVisible();
});

test("a saved split asks for a new page selection and verifies exactly the pages picked in review", async ({
  page,
}) => {
  const pdf = await PDFDocument.create();
  pdf.addPage([240, 360]);
  pdf.addPage([360, 480]);
  await page.addInitScript(() =>
    localStorage.setItem(
      "omniverto.bookmarks",
      JSON.stringify([
        { name: "Split PDF", steps: [{ id: "split", p: { pages: "3-6" } }] },
      ]),
    ),
  );
  await page.goto("/?workspace");
  await upload(page).setInputFiles({
    name: "short.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await again(page).click();
  await dialog(page).getByRole("button", { name: "Review settings" }).click();
  await page.locator(".studio-actions .primary").click();
  const editor = page.locator(".visual-dialog");
  const range = editor.getByLabel("Pages (all or 1,3-5)");
  await expect(range).toHaveValue("all");
  await range.fill("2");
  const pending = page.waitForEvent("download");
  await editor.getByRole("button", { name: "Continue" }).click();
  const result = await PDFDocument.load(
    readFileSync(await (await pending).path()),
  );
  expect(result.getPages().map((p) => p.getWidth())).toEqual([360]);
});

test("a recent suggestion disappears when the session reloads without a bookmark", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?workspace");
  const file = await png(page, "one.png");
  await upload(page).setInputFiles(file);
  await page.getByRole("button", { name: "Download JPG", exact: true }).click();
  await again(page).click();
  await expect(dialog(page).getByText("Recent · this tab")).toBeInViewport();
  await page.reload();
  await upload(page).setInputFiles(file);
  await expect(
    page.getByRole("button", { name: "Download JPG", exact: true }),
  ).toBeVisible();
  await expect(again(page)).toHaveCount(0);
});

test("saving after Bundle ZIP retains the preceding resize in bookmarks and Recents", async ({
  page,
}) => {
  await page.goto("/tools/resize-image/");
  await upload(page).setInputFiles([
    await png(page, "first.png"),
    await png(page, "second.png"),
  ]);
  await page.getByLabel("Width (px)").fill("130");
  await page
    .getByRole("button", { name: "Review result", exact: true })
    .click();
  await page.getByRole("button", { name: "Bundle ZIP", exact: true }).click();
  await page
    .getByRole("button", { name: "Bookmark steps", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Bookmarked", exact: true }),
  ).toBeDisabled();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("omniverto.bookmarks")!),
  );
  expect(saved[0].steps).toMatchObject([
    { id: "resize", p: { width: "130" } },
    { id: "zip" },
  ]);
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await expect(page.locator(".recent-row").first()).toContainText(
    "Resize image → Create ZIP",
  );
  await expect(page.locator(".recent-save").first()).toBeDisabled();
});
