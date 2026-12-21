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
  await expect(
    group(page).getByRole("button", { name: "Download JPG", exact: true }),
  ).toBeVisible();
  await expect(
    group(page).getByRole("button", { name: /Compress and download ≤200 KB/ }),
  ).toBeVisible();
  await expect(
    group(page).getByRole("button", {
      name: /Resize PNG and download 800 px wide/,
    }),
  ).toBeVisible();
  await expect(buttons(page)).toHaveCount(6);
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
    await group(page)
      .getByRole("button", {
        name: "Edit " + tool.toLowerCase() + " settings or add steps",
      })
      .click();
    await page.getByRole("button", { name: "Build steps" }).click();
    await page
      .getByRole("button", { name: "Review result", exact: true })
      .click();
    await expect(page.locator("a[download]")).toBeVisible();
    await close.click();
  }
  await expect(
    group(page).locator("[data-quick-tool]").first(),
  ).toHaveAttribute("data-quick-tool", "resize");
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
      await expect(buttons(page)).toHaveCount(6);
      await page.screenshot({
        path: test.info().outputPath("home-" + width + ".png"),
      });
      const dock = await page.locator(".dock").boundingBox();
      const actions = page.locator(".home-shortcuts button");
      await expect(actions).toHaveCount(7);
      await expect(page.locator("#home-image-notes")).toBeInViewport({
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
  const editResize = group(page).getByRole("button", {
    name: "Edit resize image settings or add steps",
  });
  await editResize.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await expect(dialog.getByLabel("Width (px)")).toHaveValue("800");
  await dialog.getByText("Build steps").click();
  await page.getByLabel("Width (px)").fill("160");
  await page
    .getByRole("button", { name: "Review result", exact: true })
    .click();
  await expect(page.locator("a[download]")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await editResize.click();
  await expect(dialog.getByLabel("Width (px)")).toHaveValue("160");
  await dialog.screenshot({
    path: info.outputPath("quick.png"),
    animations: "disabled",
  });
  const pending = page.waitForEvent("download");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await group(page)
    .getByRole("button", { name: /Resize PNG and download 160 px wide/ })
    .click();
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
  await expect(dialog.locator("#quick-image-dialog-note")).toBeInViewport({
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
    page.getByText(/JPG and fitted resize fill transparency with white/),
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
  await expect(direct).not.toHaveAttribute("aria-description");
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

test("compression downloads within its advertised per-image limit and reports the actual bytes", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles(await photo(page));
  const direct = group(page).getByRole("button", {
    name: /Compress and download ≤200 KB · JPG/,
  });
  const pending = page.waitForEvent("download");
  await direct.click();
  const download = await pending;
  const bytes = readFileSync(await download.path());
  expect(bytes.length).toBeLessThanOrEqual(200000);
  expect(download.suggestedFilename()).toBe("Garden.jpg");
  await expect(page.locator(".quick-receipt")).toContainText(
    (bytes.length / 1000).toLocaleString("en-US", {
      maximumFractionDigits: 3,
    }) + " KB",
  );
  await expect(page.locator(".quick-receipt")).toContainText("target met");
  await expect(
    page.getByRole("dialog", { name: "Quick tool options" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Selected files" }),
  ).toContainText("Garden.PNG");
  const edit = group(page).getByRole("button", {
    name: "Edit compress image settings or add steps",
  });
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await dialog.getByLabel("Maximum KB").fill("12");
  await dialog.getByRole("combobox", { name: "Image format" }).click();
  await page.getByRole("option", { name: "WebP", exact: true }).click();
  const second = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /Download ≤12 KB · WebP/ }).click();
  const result = await second;
  expect(readFileSync(await result.path()).length).toBeLessThanOrEqual(12000);
  expect(result.suggestedFilename()).toBe("Garden.webp");
  await expect(
    group(page).getByRole("button", {
      name: /Compress and download ≤12 KB · WebP/,
    }),
  ).toBeVisible();
});

test("compression keeps the requested minimum and gives a concrete adjustment when it cannot be met", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(await photo(page));
  await group(page)
    .getByRole("button", { name: "Edit compress image settings or add steps" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await dialog.getByLabel("Maximum KB").fill("200");
  await dialog.getByLabel("Minimum KB").fill("200");
  await dialog.getByRole("button", { name: /Download 200–200 KB/ }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Cannot meet the requested size range",
  );
  await dialog.getByRole("button", { name: "Remove the minimum size" }).click();
  await expect(dialog.getByLabel("Minimum KB")).toHaveValue("0");
  const pending = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /Download ≤200 KB/ }).click();
  expect(readFileSync(await (await pending).path()).length).toBeLessThanOrEqual(
    200000,
  );
  await expect(page.locator(".quick-receipt")).toContainText("target met");
});

test("resize downloads an exact PNG and supplies a valid smaller target for an extreme aspect ratio", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles(await photo(page));
  const direct = group(page).getByRole("button", {
    name: /Resize PNG and download 800 px wide/,
  });
  const pending = page.waitForEvent("download");
  await direct.click();
  let bytes = readFileSync(await (await pending).path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([800, 600]);
  await expect(page.locator(".quick-receipt")).toContainText(
    "800 × 600 px · verified",
  );
  await page.getByLabel("Remove file", { exact: true }).click();
  const tall = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 1000;
    return canvas.toDataURL().split(",")[1];
  });
  await input.setInputFiles({
    name: "Tall.png",
    mimeType: "image/png",
    buffer: Buffer.from(tall, "base64"),
  });
  await direct.click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await expect(dialog.getByRole("alert")).toContainText(
    "Requested resize exceeds",
  );
  await dialog.getByRole("button", { name: /Try \d+ px wide/ }).click();
  const width = Number(await dialog.getByLabel("Width (px)").inputValue());
  expect(width * 125).toBeLessThanOrEqual(16384);
  expect(width * width * 125).toBeLessThanOrEqual(24000000);
  const repaired = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /Download \d+ px wide/ }).click();
  bytes = readFileSync(await (await repaired).path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
    width,
    width * 125,
  ]);
  await expect(page.locator(".quick-receipt")).toContainText(
    width + " × " + width * 125 + " px",
  );
});

test("batch compression and resizing verify each output before downloading a ZIP", async ({
  page,
}) => {
  await page.goto("/");
  const first = await photo(page);
  await page.locator("input[type=file]").setInputFiles(first);
  // A successful resize makes it one of this user's batch shortcuts.
  const initial = page.waitForEvent("download");
  await group(page)
    .getByRole("button", { name: /Resize PNG and download 800 px wide/ })
    .click();
  await initial;
  await expect(page.locator(".quick-receipt")).toContainText("verified");
  const firstCompression = page.waitForEvent("download");
  await group(page)
    .getByRole("button", { name: /Compress and download ≤200 KB/ })
    .click();
  await firstCompression;
  await expect(page.locator(".quick-receipt")).toContainText("target met");
  const second = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 50;
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "Wide.png",
    mimeType: "image/png",
    buffer: Buffer.from(second, "base64"),
  });
  const original = group(page).getByRole("button", {
    name: /Compress and download ≤200 KB each · JPG \(ZIP\)/,
  });
  await expect(original).toBeVisible();
  const pending = page.waitForEvent("download");
  await original.click();
  let download = await pending;
  expect(download.suggestedFilename()).toBe("omniverto.zip");
  const compressed = Object.values(
    unzipSync(readFileSync(await download.path())),
  );
  expect(compressed).toHaveLength(2);
  for (const result of compressed) {
    expect(result.length).toBeLessThanOrEqual(200000);
    expect([...result.slice(0, 2)]).toEqual([255, 216]);
  }
  await expect(page.locator(".quick-receipt")).toContainText(
    "Downloaded 2 images · largest",
  );
  const resize = group(page).getByRole("button", {
    name: /Resize PNG and download 800 px wide each · PNG \(ZIP\)/,
  });
  const resizedPending = page.waitForEvent("download");
  await resize.click();
  download = await resizedPending;
  const resized = Object.values(
    unzipSync(readFileSync(await download.path())),
  ).map((result) => Buffer.from(result));
  expect(
    resized.map((result) => [result.readUInt32BE(16), result.readUInt32BE(20)]),
  ).toEqual([
    [800, 600],
    [800, 400],
  ]);
  await expect(page.locator(".quick-receipt")).toContainText(
    "800 × 400–600 px · verified",
  );
  await expect(page.locator(".attachment-chip")).toHaveCount(2);
});

test("keeping an image within range advertises and downloads its original format", async ({
  page,
}) => {
  await page.goto("/");
  const original = await photo(page, true);
  await page.locator("input[type=file]").setInputFiles(original);
  await group(page)
    .getByRole("button", { name: "Edit compress image settings or add steps" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Quick tool options" });
  await dialog.getByRole("combobox", { name: "Already within range" }).click();
  await page.getByRole("option", { name: "Keep originals" }).click();
  await expect(
    dialog.getByText("Files within range keep their original format.", {
      exact: false,
    }),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: /Download ≤200 KB · JPG \/ original/ })
    .click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("Garden.PNG");
  expect(readFileSync(await download.path())).toEqual(original.buffer);
  await expect(
    group(page).getByRole("button", {
      name: /Compress and download ≤200 KB · JPG \/ original/,
    }),
  ).toBeVisible();
});
