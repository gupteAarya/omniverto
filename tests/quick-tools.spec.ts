import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { quickTools, quickPreset, recentOutputs } from "../src/quick-tools";
import { step } from "../src/tools";

async function photo(page: Page, transparent = false) {
  const png = await page.evaluate((transparent) => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 60;
    const context = canvas.getContext("2d")!;
    if (!transparent) {
      context.fillStyle = "#4e8adf";
      context.fillRect(0, 0, 80, 60);
    }
    context.fillStyle = "#ffeb55";
    context.beginPath();
    context.arc(40, 30, 20, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL().split(",")[1];
  }, transparent);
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
    "Download JPG",
    "Edit",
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
  await expect(buttons(page).first()).toHaveText("Download JPG");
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
  await expect(buttons(page).first()).toHaveText("Download JPG");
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
  await expect(buttons(page).first()).toHaveText("Download JPG");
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
      await expect(buttons(page)).toHaveCount(4);
      await page.screenshot({
        path: test.info().outputPath("home-" + width + ".png"),
      });
      const dock = await page.locator(".dock").boundingBox();
      const actions = page.locator(".home-shortcuts button");
      await expect(actions).toHaveCount(5);
      await expect(page.locator("#jpg-background-note")).toBeInViewport({
        ratio: 0.99,
      });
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
    name: "Download JPGs (ZIP)",
  });
  await expect(convert).toBeInViewport();
  await group(page)
    .getByRole("button", { name: "Edit conversion format or add steps" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await expect(
    dialog.getByRole("button", { name: "Download JPGs (ZIP)" }),
  ).toBeInViewport();
  await expect(dialog.locator("#quick-jpg-background-note")).toBeInViewport({
    ratio: 0.99,
  });
  await page.screenshot({
    path: test.info().outputPath("conversion-options-mobile.png"),
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const pending = page.waitForEvent("download");
  await convert.click();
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

async function sampleImage(page: Page, bytes: Buffer, type: string) {
  return page.evaluate(
    async ({ data, type }) => {
      const image = await createImageBitmap(
        new Blob([new Uint8Array(data)], { type }),
      );
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      image.close();
      return {
        width: canvas.width,
        height: canvas.height,
        corner: [...context.getImageData(2, 2, 1, 1).data],
      };
    },
    { data: Array.from(bytes), type },
  );
}

test("one click converts a transparent PNG to JPG with the advertised white background", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page, true));
  const convert = group(page).getByRole("button", {
    name: "Download JPG",
    exact: true,
  });
  await expect(convert).toHaveAccessibleDescription(
    "Transparent areas become white in JPG.",
  );
  await expect(
    page.getByText("Transparent areas become white in JPG."),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await convert.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("Garden.jpg");
  const bytes = readFileSync(await download.path());
  expect([...bytes.slice(0, 2)]).toEqual([255, 216]);
  const decoded = await sampleImage(page, bytes, "image/jpeg");
  expect([decoded.width, decoded.height]).toEqual([80, 60]);
  expect(decoded.corner.slice(0, 3).every((value) => value >= 250)).toBe(true);
  expect(decoded.corner[3]).toBe(255);
  await expect(
    page.getByRole("dialog", { name: "Quick tool options" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Selected files" }),
  ).toContainText("Garden.PNG");
  await expect(convert).toBeEnabled();
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  await expect(page.locator(".recent-row")).toHaveCount(1);
  await expect(page.locator(".recent-row")).toContainText("Garden.jpg");
});

test("format options download a WebP and update subsequent shortcuts while keeping transparency", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page, true));
  const edit = group(page).getByRole("button", {
    name: "Edit conversion format or add steps",
  });
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  const format = dialog.getByRole("combobox", { name: "Output format" });
  await expect(format).toHaveText("JPG");
  await format.click();
  await page.getByRole("option", { name: "WebP", exact: true }).click();
  await expect(
    dialog.getByText("Transparent areas become white in JPG."),
  ).toHaveCount(0);
  const pending = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Download WebP", exact: true })
    .click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("Garden.webp");
  const bytes = readFileSync(await download.path());
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  const decoded = await sampleImage(page, bytes, "image/webp");
  expect([decoded.width, decoded.height, decoded.corner[3]]).toEqual([
    80, 60, 0,
  ]);
  await expect(dialog).toBeHidden();
  const direct = group(page).getByRole("button", {
    name: "Download WebP",
    exact: true,
  });
  await expect(direct).toBeEnabled();
  await expect(page.locator("#jpg-background-note")).toHaveCount(0);
  await page.getByLabel("Remove file", { exact: true }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles({ ...(await photo(page, true)), name: "Another.png" });
  await expect(direct).toBeVisible();
  const repeated = page.waitForEvent("download");
  await direct.click();
  expect((await repeated).suggestedFilename()).toBe("Another.webp");
  await expect(direct).toBeEnabled();
  await edit.click();
  await expect(format).toHaveText("WebP");
  await format.click();
  await page.getByRole("option", { name: "PNG", exact: true }).click();
  const pngPending = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Download PNG", exact: true })
    .click();
  const png = await pngPending;
  expect(png.suggestedFilename()).toBe("Another.png");
  const pngBytes = readFileSync(await png.path());
  expect(pngBytes.toString("ascii", 1, 4)).toBe("PNG");
  const pngImage = await sampleImage(page, pngBytes, "image/png");
  expect([pngImage.width, pngImage.height, pngImage.corner[3]]).toEqual([
    80, 60, 0,
  ]);
  await expect(
    group(page).getByRole("button", { name: "Download PNG", exact: true }),
  ).toBeEnabled();
});

test("conversion options carry the selected format into editable steps", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page));
  await group(page)
    .getByRole("button", { name: "Edit conversion format or add steps" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await dialog.getByRole("combobox", { name: "Output format" }).click();
  await page.getByRole("option", { name: "PNG", exact: true }).click();
  await dialog.getByRole("button", { name: "Build steps" }).click();
  await expect(
    page.getByRole("combobox", { name: "Output format" }),
  ).toHaveText("png");
  await expect(page.getByRole("button", { name: "Add step" })).toBeVisible();
  await expect(page.locator(".source-row")).toContainText("Garden.PNG");
});

test("a failed direct conversion keeps its original file and can be retried", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  const direct = group(page).getByRole("button", {
    name: "Download JPG",
    exact: true,
  });
  await direct.click();
  await expect(page.getByRole("alert")).toContainText(
    "Cannot decode broken.png",
  );
  await expect(direct).toBeEnabled();
  await expect(
    page.getByRole("group", { name: "Selected files" }),
  ).toContainText("broken.png");
  await page.getByLabel("Remove file", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles(await photo(page));
  const pending = page.waitForEvent("download");
  await direct.click();
  expect((await pending).suggestedFilename()).toBe("Garden.jpg");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
