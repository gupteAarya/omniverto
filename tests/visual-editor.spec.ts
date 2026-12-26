import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { PDFDocument } from "pdf-lib";
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
});
async function photo(page: Page) {
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 300;
    c.getContext("2d")!.fillRect(0, 0, 600, 300);
    return c.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
}
async function plan(page: Page, q: string) {
  await page.getByLabel("File instructions").fill(q);
  await page.getByLabel("Plan request").click();
  await page
    .getByRole("button", { name: /Run all steps|Run tool/ })
    .click({ timeout: 5000 });
}
test("agent pauses on the resized input and exports the selected crop", async ({
  page,
}) => {
  await photo(page);
  await plan(page, "resize to 400px then crop image");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("400 × 200");
  await dialog.getByText("1:1").click();
  await page.screenshot({ path: test.info().outputPath("crop.png") });
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".output")).toBeVisible();
  const size = await page
    .locator("a[download]")
    .first()
    .evaluate(async (a) => {
      const image = await createImageBitmap(
        await (await fetch((a as HTMLAnchorElement).href)).blob(),
      );
      return [image.width, image.height];
    });
  expect(size).toEqual([200, 200]);
});
test("custom placement is reversible on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await photo(page);
  await page.locator("[data-tool=watermark]").click();

  const dialog = page.locator(".studio-shell");
  await dialog
    .locator(".visual-surface img")
    .click({ position: { x: 80, y: 55 } });
  await expect(dialog.getByLabel("Position")).toHaveText("Custom");
  await expect(
    dialog.getByRole("button", { name: "Download PNG", exact: true }),
  ).toBeInViewport();
  await expect
    .poll(() =>
      dialog.locator(".visual-surface img").evaluate((element) => {
        const c = document.createElement("canvas");
        const g = c.getContext("2d")!;
        g.drawImage(element, 0, 0, 300, 150);
        return g
          .getImageData(60, 35, 60, 40)
          .data.some((v, i) => i % 4 === 0 && v > 0);
      }),
    )
    .toBe(true);
  await page.screenshot({ path: test.info().outputPath("mark.png") });
  await dialog.getByLabel("Position").click();
  await page.getByRole("option", { name: "Bottom right" }).click();
  await expect(dialog.getByRole("combobox", { name: "Position" })).toHaveText(
    "Bottom right",
  );
});
test("signing selects the previewed page", async ({ page }) => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.addPage();
  await page.locator("input[type=file]").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.locator("[data-tool=sign]").click();

  const dialog = page.locator(".studio-shell");
  await dialog.getByLabel("Next page").click({ timeout: 5000 });
  await dialog.getByLabel("Typed signature").fill("Sam");
  await dialog.locator(".visual-surface img").click();

  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("2");
});
for (const audio of [true, false])
  test(
    (audio ? "audio" : "video") + " plays and trims a chosen interval",
    async ({ page }) => {
      test.skip(!process.env.FFMPEG);
      const fixture = test.info().outputPath(audio ? "test.wav" : "test.webm");
      execFileSync(process.env.FFMPEG!, [
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        audio ? "sine=frequency=440:duration=6" : "color=red:s=320x180:d=6",
        ...(audio ? ["-f", "wav"] : ["-c:v", "libvpx", "-f", "webm"]),
        fixture,
      ]);
      await page.locator("input[type=file]").setInputFiles(fixture);
      await page
        .locator(audio ? "[data-tool=aTrim]" : "[data-tool=trim]")
        .click();

      const dialog = page.locator(".studio-shell");
      await dialog
        .getByLabel("Trim start", { exact: true })
        .fill("1", { timeout: 5000 });
      await dialog.getByLabel("Trim end", { exact: true }).fill("2");
      await dialog.getByText(/Play selection/).click();
      await page.screenshot({ path: test.info().outputPath("timeline.png") });
      const media = dialog.locator(audio ? "audio" : "video");
      // Headless Chrome can lack a running audio output clock. Seek past the
      // endpoint through the player to exercise the same stop condition.
      if (audio)
        await media.evaluate((element) => {
          const el = element as HTMLMediaElement;
          if (!el.paused && el.currentTime === 1) el.currentTime = 2.05;
        });
      await expect
        .poll(() =>
          media.evaluate((element) => {
            const el = element as HTMLMediaElement;
            return { paused: el.paused, time: el.currentTime };
          }),
        )
        .toEqual({ paused: true, time: 2 });

      await page.getByRole("button", { name: "Run tool" }).click();
      await expect(page.locator(".output")).toBeVisible({ timeout: 12000 });
      await expect(page.locator(".output .transport")).toBeVisible();
      await expect(page.locator(".output [controls]")).toHaveCount(0);
      const duration = await page
        .locator("a[download]")
        .first()
        .evaluate(
          (a) =>
            new Promise<number>((resolve, reject) => {
              const el = document.createElement("video");
              el.onloadedmetadata = () => resolve(el.duration);
              el.onerror = reject;
              el.src = (a as HTMLAnchorElement).href;
            }),
        );
      expect(Math.abs(duration - 1)).toBeLessThan(0.15);
    },
  );

test("stopping a review keeps the workflow and a manual crop edit skips review", async ({
  page,
}) => {
  await photo(page);
  await plan(page, "crop this image");
  await page.getByRole("button", { name: "Stop" }).click({ timeout: 4000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".output")).toHaveCount(0);
  await page.getByLabel("Width (px)").fill("250");
  await page.getByRole("button", { name: /Run all steps|Run tool/ }).click();
  await expect(page.locator(".output")).toBeVisible();
});
test("file order controls determine the pages in the merged PDF", async ({
  page,
}) => {
  const files = await Promise.all(
    [100, 200].map(async (width) => {
      const doc = await PDFDocument.create();
      doc.addPage([width, 300]);
      return {
        name: width + ".pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(await doc.save()),
      };
    }),
  );
  await page.locator("input[type=file]").setInputFiles(files);
  await page.locator("[data-tool=merge]").click();

  await page.getByLabel("Move 200.pdf earlier").click({ timeout: 4000 });

  await page.getByRole("button", { name: "Review result" }).click();
  const bytes = await page
    .locator("a[download]")
    .first()
    .evaluate(
      async (a) =>
        Array.from(
          new Uint8Array(
            await (await fetch((a as HTMLAnchorElement).href)).arrayBuffer(),
          ),
        ),
      undefined,
      { timeout: 5000 },
    );
  expect(
    (await PDFDocument.load(Uint8Array.from(bytes)))
      .getPages()
      .map((p) => p.getWidth()),
  ).toEqual([200, 100]);
});

for (const width of [375, 1280])
  test("crop and edit multiple steps at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 800 ? 780 : 740 });
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    await photo(page);
    await page.locator("[data-tool=resize]").click();
    await page.getByLabel("Width (px)").fill("480");
    await page.getByRole("button", { name: "Add step" }).click();
    await page.getByRole("option", { name: "Crop image", exact: true }).click();
    const editor = page.getByRole("region", { name: "File editor" });
    await expect(editor).toContainText("480 × 240");
    await editor.getByRole("button", { name: "Custom" }).click();
    await editor.getByLabel("Ratio width").fill("5");
    await editor.getByLabel("Ratio height").fill("4");
    await expect(editor.getByLabel("Width (px)")).toHaveValue("300");
    await expect(editor.getByLabel("Height (px)")).toHaveValue("240");
    const grip = editor.locator('[data-corner="br"]');
    const rect = await grip.boundingBox();
    await page.mouse.move(rect!.x + 12, rect!.y + 12);
    await page.mouse.down();
    await page.mouse.move(rect!.x - 40, rect!.y - 35, { steps: 6 });
    await page.mouse.up();
    const w = Number(await editor.getByLabel("Width (px)").inputValue());
    const h = Number(await editor.getByLabel("Height (px)").inputValue());
    expect(w).toBeLessThan(300);
    expect(w / h).toBeCloseTo(1.25, 1);
    await expect(page.getByText("Run all steps")).toBeInViewport();
    await expect(page.locator(".all-tools-view")).toBeHidden();
    await page.screenshot({
      path: test.info().outputPath("steps" + width + ".png"),
    });
    await editor.getByText("1. Resize image").click();
    await editor.getByLabel("Width (px)").fill("440");
    await editor.getByText("2. Crop image").click();
    await expect(editor).toContainText("440 × 220");
    await editor.getByLabel("Move step up").click();
    await expect(editor.getByText("1. Crop image")).toBeVisible();
    await editor.getByLabel("Remove step").click();
    await expect(
      editor.getByRole("heading", { name: "Resize image" }),
    ).toBeVisible();
    await expect(
      editor.getByRole("button", { name: "Download PNG", exact: true }),
    ).toBeVisible();
  });
test("playback speed is set on the player without a second form", async ({
  page,
}) => {
  test.skip(!process.env.FFMPEG);
  const audio = test.info().outputPath("sound.wav");
  execFileSync(process.env.FFMPEG!, [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=5",
    audio,
  ]);
  await page.locator("input[type=file]").setInputFiles(audio);
  await page.locator("[data-tool=aSpeed]").click();
  const editor = page.getByRole("region", { name: "File editor" });
  await expect(
    editor.getByRole("group", { name: "Playback controls" }),
  ).toBeVisible();
  await expect(editor.locator("audio")).toHaveJSProperty("controls", false);
  await editor.getByLabel("Mute playback", { exact: true }).click();
  await expect(editor.locator("audio")).toHaveJSProperty("muted", true);
  await editor.getByLabel("Unmute playback").click();
  await expect(editor.locator("audio")).toHaveJSProperty("muted", false);
  await expect(
    editor.getByRole("group", { name: "Playback speed" }),
  ).toHaveCount(1);
  await editor.getByRole("button", { name: "1.25×", exact: true }).click();
  await expect(editor.locator("audio")).toHaveJSProperty("playbackRate", 1.25);
  await page.screenshot({ path: test.info().outputPath("speed.png") });
});

test("loading a short recording does not confirm a trim or add an undo step", async ({
  page,
}) => {
  test.skip(!process.env.FFMPEG);
  const path = test.info().outputPath("short.wav");
  execFileSync(process.env.FFMPEG!, [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=2",
    path,
  ]);
  await page.locator("input[type=file]").setInputFiles(path);
  await page.getByLabel("File instructions").fill("trim audio");
  await page.getByLabel("Plan request").click();
  const board = page.locator(".flow-board");
  await expect(board.getByLabel("End (s)", { exact: true })).toHaveValue("2");
  await expect(board).toContainText("Choose the part to keep.");
  await expect(page.getByLabel("Undo", { exact: true })).toBeDisabled();
  await board.getByRole("button", { name: "Run tool" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Choose the part to keep.");
  await dialog.getByText("Stop", { exact: true }).click();
  await board.getByLabel("Trim end", { exact: true }).fill("1");
  await expect(
    board.getByRole("button", { name: "Run & download" }),
  ).toBeVisible();
});

for (const audio of [false, true]) {
  test(`Verto opens a processed ${audio ? "audio" : "video"} timeline in step two without an extra click`, async ({
    page,
  }, info) => {
    test.skip(!process.env.FFMPEG);
    const fixture = info.outputPath(audio ? "sample.wav" : "sample.webm");
    execFileSync(process.env.FFMPEG!, [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      audio ? "sine=frequency=440:duration=6" : "color=red:s=320x180:d=6",
      ...(audio ? [] : ["-c:v", "libvpx"]),
      fixture,
    ]);
    await page.locator("input[type=file]").setInputFiles(fixture);
    await page
      .getByLabel("File instructions")
      .fill(
        audio
          ? "Convert audio to MP3 then trim audio"
          : "Mute video then trim video",
      );
    await page.getByLabel("Plan request").click();
    const second = page.locator("details.step").nth(1);
    await second.locator("summary").click({ timeout: 8000 });
    await expect(second.getByLabel("Trim start", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    const media = second.locator(audio ? "audio" : "video").first();
    await expect
      .poll(() => media.evaluate((el) => (el as HTMLMediaElement).duration))
      .toBeGreaterThan(5);
    await expect(second.getByText("Preview previous steps")).toHaveCount(0);
    const track = second.locator(".trim-track");
    await expect(track).toBeVisible();
    await track.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("step-two.png") });
  });
}

test("large media offers an explicit timeline action and loads the earlier output", async ({
  page,
}, info) => {
  test.skip(!process.env.FFMPEG);
  const fixture = info.outputPath("large.wav");
  execFileSync(process.env.FFMPEG!, [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=r=44100:cl=stereo",
    "-t",
    "70",
    fixture,
  ]);
  await page.locator("input[type=file]").setInputFiles(fixture);
  await page
    .getByLabel("File instructions")
    .fill("Convert audio to MP3 then trim audio");
  await page.getByLabel("Plan request").click();
  const second = page.locator("details.step").nth(1);
  await second.locator("summary").click({ timeout: 8000 });
  await second.getByRole("button", { name: "Prepare trim timeline" }).click();
  await expect(second.locator(".trim-track")).toBeVisible({ timeout: 20000 });
});
