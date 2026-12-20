import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { quickTools, quickPreset, recentOutputs } from "../src/quick-tools";
import { step } from "../src/tools";

async function photo(page: Page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 60;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#4e8adf";
    context.fillRect(0, 0, 80, 60);
    context.fillStyle = "#ffeb55";
    context.beginPath();
    context.arc(40, 30, 20, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL().split(",")[1];
  });
  return {
    name: "Garden.PNG",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
}
const group = (page: Page) => page.getByRole("group", { name: "Quick tools" });
const buttons = (page: Page) => group(page).getByRole("button");

test("quick tools follow extensions and only offer compatible batch actions", () => {
  const ids = (...names: string[]) =>
    quickTools(
      names.map((name) => new File([], name)),
      [],
    ).map((t) => t.id);
  expect(ids()).toEqual([]);
  expect(ids("a.project.JpG")).toEqual(["convert", "compress", "resize"]);
  expect(ids("a.png", "b.jpg")[0]).toBe("pdf");
  expect(ids("one.pdf")).not.toContain("merge");
  expect(ids("one.pdf", "two.PDF")[0]).toBe("merge");
  expect(ids("movie.MOV")[0]).toBe("vCompress");
  expect(ids("voice.MP3")[0]).toBe("aConvert");
  expect(ids("clip.GIF")[0]).toBe("gCompress");
  expect(ids("movie.mp4", "track.srt")[0]).toBe("vSub");
  expect(ids("music.mp3", "movie.mp4").slice(0, 2)).toEqual([
    "vMix",
    "vReplace",
  ]);
  expect(ids("movie.mp4", "movie2.mp4")).not.toContain("vMix");
  expect(ids("list.csv").slice(0, 2)).toEqual(["csvExcel", "csvJson"]);
  expect(ids("deck.PPTX")[0]).toBe("slidesPDF");
  expect(ids("report.docx")[0]).toBe("wordPDF");
  expect(ids("data.xlsx")[0]).toBe("excelPDF");
  expect(ids("pack.ZIP")[0]).toBe("unzip");
  expect(ids("unknown")).toEqual(["zip", "rename", "inspect"]);
  expect(ids("a.mp4", "b.png")).toEqual(ids("b.png", "a.mp4"));
  expect(ids(...Array(21).fill("file.mp4"))).not.toContain("vMerge");
  expect(
    quickTools([new File([], "clipboard", { type: "image/jpeg" })], [])[0].id,
  ).toBe("convert");
});

test("each successful batch counts once, with ties broken by recency", () => {
  const file = new File([], "image.jpeg");
  const batch = recentOutputs(
    [file, file],
    [step("rotate"), step("rotate"), step("combine")],
    [file, file, file],
  );
  const run = () => recentOutputs([file], [step("crop")], [file]);
  const recent = [...batch, ...run()];
  expect(quickTools([file], recent).map((t) => t.id)).toEqual([
    "rotate",
    "crop",
    "convert",
  ]);
  expect(quickTools([file], [...recent, ...run()])[0].id).toBe("crop");
  expect(quickTools([new File([], "clip.pdf")], recent)[0].id).toBe(
    "pdfCompress",
  );
});

test("uploads update shortcuts and removing the final file restores View all tools alone", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator("input[type=file]");
  await expect(group(page)).toHaveCount(0);
  await input.setInputFiles(await photo(page));
  await expect(buttons(page)).toHaveText([
    "Convert image",
    "Compress image",
    "Resize image",
  ]);
  await expect(page.locator(".composer-resizing")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("desktop.png") });
  await input.setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("note"),
  });
  await expect(buttons(page)).toHaveText([
    "Create ZIP",
    "Bulk rename files",
    "Inspect",
  ]);
  await page.getByLabel("Remove file", { exact: true }).last().click();
  await expect(buttons(page).first()).toHaveText("Convert image");
  await page.getByLabel("Remove file", { exact: true }).click();
  await expect(group(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "View all tools" }),
  ).toBeVisible();
});

test("successful runs personalize home shortcuts and clearing Recents resets them", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page));
  const close = page.getByRole("button", { name: "Close", exact: true });
  await buttons(page).last().click();
  await page.getByRole("button", { name: "Build steps" }).click();
  await expect(page.getByLabel("Width (px)")).toBeVisible();
  await close.click();
  await expect(buttons(page).first()).toHaveText("Convert image");
  for (const tool of ["Resize image", "Resize image", "Compress image"]) {
    await group(page).getByRole("button", { name: tool }).click();
    await page.getByRole("button", { name: "Build steps" }).click();
    await page.getByRole("button", { name: "Run tool" }).click();
    await expect(page.locator("a[download]")).toBeVisible();
    await close.click();
  }
  await expect(buttons(page).first()).toHaveText("Resize image");
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await expect(page.locator(".recent-row")).toHaveCount(3);
  await page.getByRole("button", { name: "Clear list" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(buttons(page).first()).toHaveText("Convert image");
});
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 768],
]) {
  test(
    "floating shortcuts fit below the composer at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await page.locator("input[type=file]").setInputFiles(await photo(page));
      await expect(buttons(page)).toHaveCount(3);
      await page.screenshot({
        path: test.info().outputPath("home-" + width + ".png"),
      });
      const dock = await page.locator(".dock").boundingBox();
      const actions = page.locator(".home-shortcuts button");
      await expect(actions).toHaveCount(4);
      for (const action of await actions.all()) {
        const rect = await action.boundingBox();
        expect(rect!.y).toBeGreaterThan(dock!.y + dock!.height - 1);
        expect(rect!.x).toBeGreaterThanOrEqual(0);
        expect(rect!.x + rect!.width).toBeLessThanOrEqual(width);
        await expect(action).toBeInViewport({ ratio: 0.99 });
      }
      await page.getByRole("button", { name: "View all tools" }).click();
      await expect(page.getByLabel("Search all tools")).toBeVisible();
      await expect(group(page)).toHaveCount(0);
    },
  );
}

test("quick presets use the latest compatible settings without keeping private input", () => {
  const image = new File([], "photo.png"),
    pdf = new File([], "report.pdf");
  const history = recentOutputs(
    [image],
    [step("resize", { width: "126" }), step("watermark", { text: "private" })],
    [image],
  );
  expect(history[0].run.presets.has("watermark")).toBe(false);
  expect(quickPreset("watermark", [image], history).needsSetup).toBe(true);
  expect(quickPreset("resize", [image], history).item.p.width).toBe("126");
  expect(quickPreset("resize", [pdf], history).previous).toBe(false);
  expect(quickPreset("resize", [image], []).previous).toBe(false);
});
test("quick download repeats edited dimensions and keeps the original on Home", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page));
  const resize = group(page).getByRole("button", { name: "Resize image" });
  await resize.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await expect(dialog).toContainText("Default settings");
  await dialog.getByText("Build steps").click();
  await page.getByLabel("Width (px)").fill("160");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator("a[download]")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await resize.click();
  await expect(dialog).toContainText("Last used settings");
  await expect(dialog).toContainText("160");
  await dialog.screenshot({
    path: info.outputPath("quick.png"),
    animations: "disabled",
  });
  const pending = page.waitForEvent("download");
  await dialog.getByText("Download now").click();
  const bytes = readFileSync(await (await pending).path());
  expect(bytes.readUInt32BE(16)).toBe(160);
  expect(bytes.readUInt32BE(20)).toBe(120);
  await expect(dialog).toBeHidden();
  await expect(group(page)).toBeVisible();
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await expect(page.locator(".recent-row")).toHaveCount(2);
});
test("quick download bundles every batch result and allows cancelling on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const file = await photo(page);
  await page
    .locator("input[type=file]")
    .setInputFiles([file, { ...file, name: "B.png" }]);
  const convert = group(page).getByRole("button", {
    name: "Convert image formats",
  });
  await convert.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await expect(dialog.getByText("Download now")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await convert.click();
  const pending = page.waitForEvent("download");
  await dialog.getByText("Download now").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("omniverto.zip");
  const entries = Object.values(unzipSync(readFileSync(await download.path())));
  expect(entries.length).toBe(2);
  for (const entry of entries)
    expect([...entry.slice(0, 2)]).toEqual([255, 216]);
});

test("a trim shortcut goes straight to the editor with the selected file", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "clip.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("test"),
  });
  const trim = group(page).getByRole("button", { name: "Trim video" });
  await expect(trim).not.toHaveAttribute("aria-haspopup", "dialog");
  await trim.click();
  await expect(page.locator(".studio-body")).toContainText("clip.mp4");
  await expect(page.locator(".quick-choice")).toHaveCount(0);
});
