import { execFileSync } from "node:child_process";
import { test, expect, type Page } from "@playwright/test";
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
test("resize updates the split view and supports pointer, keyboard and side by side", async ({
  page,
}) => {
  await photo(page);
  await page.locator("[data-tool=resize]").click();
  await page.getByLabel("Width (px)").fill("480");
  const frame = page.locator(".compare-wipe");
  await expect(frame).toContainText("480 × 240");
  const slider = frame.getByRole("slider", { name: "Reveal original" });
  await slider.scrollIntoViewIfNeeded();
  const b = (await slider.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.75, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(Number(await slider.inputValue())).toBeCloseTo(75, 0);
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("1");
  await page.getByRole("button", { name: "Side by side" }).click();
  await expect(page.locator(".compare-grid img")).toHaveCount(2);
  await page.getByLabel("Width (px)").fill("240");
  await expect(page.locator(".compare-grid")).toContainText("240 × 120");
});
test("image conversion compares the encoded result before and after running", async ({
  page,
}) => {
  await photo(page);
  await page.locator("[data-tool=convert]").click();
  await expect(page.locator(".compare-wipe")).toContainText("JPG");
  await page
    .getByRole("button", { name: "Review result", exact: true })
    .click();
  await page.getByText("Compare before and after").click();
  await expect(
    page.locator(".result-comparison .compare-wipe img"),
  ).toHaveCount(2);
});
test("compare video frames by relative position and switch to playable clips", async ({
  page,
}) => {
  test.skip(!process.env.FFMPEG);
  const fixture = test.info().outputPath("source.webm");
  execFileSync(process.env.FFMPEG!, [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=blue:s=160x90:d=3",
    "-c:v",
    "libvpx",
    fixture,
  ]);
  await page.locator("input[type=file]").setInputFiles(fixture);
  await page.locator("[data-tool=trim]").click();
  await page.getByLabel("Trim end", { exact: true }).fill("2");
  await page.getByText("Render preview").click();
  await expect(page.locator(".compare-wipe video")).toHaveCount(2, {
    timeout: 15000,
  });
  await page.getByLabel("Clip position").fill("50");
  await expect
    .poll(() =>
      page
        .locator(".compare-wipe video")
        .evaluateAll((v) =>
          v.map((el) => Math.round((el as HTMLVideoElement).currentTime * 10)),
        ),
    )
    .toEqual([15, 10]);
  await page.getByText("Side by side").click();
  await expect(page.locator(".compare-grid video[controls]")).toHaveCount(2);
});
