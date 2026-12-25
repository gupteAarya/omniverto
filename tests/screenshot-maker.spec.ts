import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { step } from "../src/tools";
import { toolPath } from "../src/tool-routes";
import { conflict } from "../src/workflow";
import { localPlan } from "../src/agent";
import { reusableStep } from "../src/reuse";

test.use({ reducedMotion: "reduce" });
test("Screenshot maker plans feed image tools and bookmarks forget text", () => {
  expect(localPlan("code screenshot", [])[0].id).toBe("screenshot");
  const s = step("screenshot", { data: "private code", values: "[]" });
  expect(reusableStep(s).p.data).toBe("");
  expect(conflict([], [s, step("resize")])).toBeUndefined();
});
async function exported(page: Page, w: number, h: number) {
  const preview = await page
    .locator(".shot-art canvas")
    .evaluate((el: HTMLCanvasElement) => el.toDataURL().split(",")[1]);
  const next = page.waitForEvent("download", { timeout: 6000 });
  await page.getByRole("button", { name: "Download PNG" }).click();
  const bytes = readFileSync(await (await next).path());
  expect(bytes.readUInt32BE(16)).toBe(w);
  expect(bytes.readUInt32BE(20)).toBe(h);
  // Compare rendered pixels, independent of the browser's PNG compression.
  const diff = await page.evaluate(
    async ([a, b]) => {
      async function pixels(data: string) {
        const img = await createImageBitmap(
          await (await fetch("data:image/png;base64," + data)).blob(),
        );
        const c = new OffscreenCanvas(img.width, img.height).getContext("2d")!;
        c.drawImage(img, 0, 0);
        return c.getImageData(0, 0, img.width, img.height).data;
      }
      const before = await pixels(a),
        after = await pixels(b);
      return before.reduce((n, v, i) => n + (v !== after[i] ? 1 : 0), 0);
    },
    [preview, bytes.toString("base64")],
  );
  expect(diff).toBe(0);
}
test("code, draggable captions and arrows export exactly as displayed", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.goto("/" + toolPath("screenshot"));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Use this example").click();
  await page.screenshot({ path: info.outputPath("start.png") });
  await button("Caption").click();
  await page.getByLabel("Caption text").fill("One more thing.");
  async function drag(selector: string, dx: number, dy: number) {
    const rect = await page.locator(selector).boundingBox();
    const x = rect!.x + rect!.width / 2,
      y = rect!.y + rect!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
  }
  await drag(".shot-bound", 30, -20);
  await expect(page.getByRole("slider", { name: "Across" })).not.toHaveValue(
    "50",
  );
  await drag(".shot-handle", 42, 8);
  await expect(page.getByRole("slider", { name: "Font size" })).not.toHaveValue(
    "6",
  );
  await button("Arrow").click();
  await drag('[data-handle="end"]', 35, 25);
  await expect(page.getByRole("slider", { name: "End X" })).not.toHaveValue(
    "55",
  );
  await page.screenshot({ path: info.outputPath("layers.png") });
  await button("Done").click();
  await page.getByRole("combobox", { name: "Canvas size" }).click();
  await page.getByRole("option", { name: /YouTube thumbnail/ }).click();
  await exported(page, 1280, 720);
});
test("mobile post layouts support a custom canvas and hand-drawn crop", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/" + toolPath("screenshot"));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Post").click();
  await page.getByLabel("Post text").fill("First line\nSecond line");
  await page.getByRole("combobox", { name: "Canvas size" }).click();
  await page.getByRole("option", { name: /Instagram portrait/ }).click();
  await page.screenshot({ path: info.outputPath("phone.png") });
  await exported(page, 1080, 1350);
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 500;
    c.height = 300;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#22c";
    ctx.fillRect(0, 0, 500, 300);
    ctx.fillStyle = "#f78";
    ctx.fillRect(0, 0, 200, 200);
    return c.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await button("Crop image").click();
  await expect(page.locator(".crop-box")).toBeVisible();
  await page.getByLabel("Width (px)", { exact: true }).fill("200");
  await page.getByLabel("Height (px)", { exact: true }).fill("200");
  await button("Apply crop").click();
  await button("Fill").click();
  await page.getByRole("combobox", { name: "Canvas size" }).click();
  await page.getByRole("option", { name: /Custom/ }).click();
  await page.getByLabel("Canvas width").fill("560");
  await page.getByLabel("Canvas height").fill("320");
  await expect(page.locator(".shot-art canvas")).toHaveAttribute(
    "width",
    "560",
  );
  await exported(page, 560, 320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("capture one frame, switch post templates and restore original pixels", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 623, height: 828 });
  await page.goto("/" + toolPath("screenshot"));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const strip = page.getByRole("group", { name: "Screenshot templates" });
  const swatch = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 500;
    const ctx = c.getContext("2d")!;
    const bg = ctx.createLinearGradient(0, 0, 600, 500);
    bg.addColorStop(0, "#443293");
    bg.addColorStop(0.5, "#ff9392");
    bg.addColorStop(1, "#eee29d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 500);
    ctx.fillStyle = "#fff8cc";
    ctx.beginPath();
    ctx.arc(562, 233, 81, 0, Math.PI * 2);
    ctx.fill();
    for (const [i, color] of ["#793c85", "#4c2764", "#181a3c"].entries()) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 500);
      for (let x = 0; x <= 800; x += 100)
        ctx.lineTo(x, 220 + 70 * i + Math.sin(x * 0.011 + 2 * i) * 73);
      ctx.lineTo(800, 500);
      ctx.fill();
    }
    const stream = c.captureStream(10);
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
      value: async () => {
        requestAnimationFrame(() => ctx.fillRect(0, 490, 1, 1));
        return stream;
      },
    });
    Object.defineProperty(window, "captureStopped", {
      get: () => !stream.active,
    });
    return c.toDataURL().split(",")[1];
  });
  await button("Capture").click();
  await expect(button("Crop image")).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "captureStopped"))).toBe(
    true,
  );
  await expect(button("Raw")).toHaveAttribute("aria-pressed", "true");
  await exported(page, 800, 500);
  const image = page.locator(".shot-art canvas");
  const before = await image.evaluate((el: HTMLCanvasElement) =>
    el.toDataURL(),
  );
  expect(before.length).toBeGreaterThan(swatch.length * 0.15);
  for (const [name, w, h] of [
    ["Instagram", 1080, 1350],
    ["X", 1600, 900],
    ["Facebook", 1200, 630],
    ["YouTube", 1280, 720],
    ["Code", 1600, 1000],
    ["Frame", 1600, 1000],
  ] as const) {
    await strip.getByRole("button", { name, exact: true }).click();
    if (name === "Instagram") {
      await page.getByLabel("Post caption").fill("Sunset over the hills.");
      await page.getByLabel("Activity").fill("128 likes");
      await strip.scrollIntoViewIfNeeded();
    }
    if (name === "Code")
      await page.getByLabel("Window title").fill("sunset.ts");
    await expect(image).toHaveAttribute("width", String(w));
    await expect(image).toBeVisible();
    await page.screenshot({ path: info.outputPath(name + ".png") });
    await exported(page, w, h);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(623);
  }
  await button("Raw").click();
  expect(await image.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(
    before,
  );
});
