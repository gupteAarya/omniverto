import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("dropping a file into the editor keeps the search and the active category", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.getByRole("button", { name: "Images", exact: true }).click();
  await page.getByLabel("Search all tools").fill("crop");
  await page.locator("[data-tool=crop]").click();
  await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 360;
    const payload = await (await fetch(c.toDataURL())).blob();
    const transfer = new DataTransfer();
    transfer.items.add(
      new File([payload], "dropped.png", { type: "image/png" }),
    );
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer }));
  });
  await expect(page.locator(".crop-box")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByLabel("Search all tools")).toHaveValue("crop");
  await expect(
    page.getByRole("button", { name: "Images", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("dragging the audio handles updates the exact times", async ({ page }) => {
  test.skip(!process.env.FFMPEG);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const path = test.info().outputPath("intro.wav");
  execFileSync(process.env.FFMPEG!, [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=10",
    path,
  ]);
  await page.locator("[type=file]").setInputFiles(path);
  await page.locator("[data-tool=aTrim]").click();
  await expect(page.locator(".trim-track")).toBeVisible();
  const track = (await page.locator(".trim-track").boundingBox())!;
  for (const [handle, position] of [
    ["start", 0.2],
    ["end", 0.7],
  ] as const) {
    const bounds = (await page
      .locator('[data-grip="' + handle + '"]')
      .boundingBox())!;
    const y = track.y + track.height / 2;
    await page.mouse.move(bounds.x + 8, y);
    await page.mouse.down();
    await page.mouse.move(track.x + position * track.width, y, { steps: 8 });
    await page.mouse.up();
  }
  expect(
    Number(await page.getByLabel("Start (s)", { exact: true }).inputValue()),
  ).toBeCloseTo(2, 1);
  expect(
    Number(await page.getByLabel("End (s)", { exact: true }).inputValue()),
  ).toBeCloseTo(7, 1);
});
