import { test, expect, type Page } from "@playwright/test";
import { quickTools, recentOutputs } from "../src/quick-tools";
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
  await expect(page.getByLabel("Width (px)")).toBeVisible();
  await close.click();
  await expect(buttons(page).first()).toHaveText("Convert image");
  for (const tool of ["Resize image", "Resize image", "Compress image"]) {
    await group(page).getByRole("button", { name: tool }).click();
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
