import { test, expect } from "@playwright/test";
import { localPlan } from "../src/agent";
import { conflict, directEdit, integrate } from "../src/workflow";
import { step } from "../src/tools";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { containsPrivateInstruction } from "../src/local-intent";

const image = new File([], "picture.png", { type: "image/png" });
const pdf = new File([], "document.pdf", { type: "application/pdf" });
const video = new File([], "clip.mp4", { type: "video/mp4" });
const audio = new File([], "song.mp3", { type: "audio/mpeg" });
const svg = new File([], "artwork.svg", { type: "image/svg+xml" });

for (const [request, files, expected] of [
  [
    "Resize to 800px, convert to JPG and zip",
    [image],
    ["resize", "convert", "zip"],
  ],
  ["Resize to 800px, convert to JPG and zip", [], ["resize", "convert", "zip"]],
  [
    "Resize this image to 800px, convert to JPG and zip",
    [svg],
    ["resize", "convert", "zip"],
  ],
  ["Convert SVG to PNG", [svg], ["convert"]],
  [
    "Resize to 800px, convert to JPG, and zip",
    [svg],
    ["resize", "convert", "zip"],
  ],
  ["Compress to 500 KB", [svg], ["compress"]],
  ["Under 5 MB", [video], ["vCompress"]],
  ["SVG optimiser", [svg], ["svgOpt"]],
  ["Convert PNG to PDF under 200 KB", [image], ["pdf", "pdfCompress"]],
  ["Convert from JPG to PNG", [image], ["convert"]],
  ["Convert video to MP3 under 2 MB", [video], ["vAudio", "aCompress"]],
  ["Convert video to MP4 under 2 MB", [video], ["vCompress"]],
  ["Merge PDFs and compress to 1 MB", [pdf, pdf], ["merge", "pdfCompress"]],
  ["Split PDF pages 1,3-5 then zip", [pdf], ["split", "zip"]],
  [
    "Extract audio then compress to 2 MB and zip",
    [video],
    ["vAudio", "aCompress", "zip"],
  ],
  ["Turn this into a GIF", [video], ["vFrames", "gif"]],
  ["Trim audio from 1 to 5 seconds", [audio], ["aTrim"]],
  ["Change to 300 DPI then invert colors", [image], ["dpi", "invert"]],
  ["Create a QR code for hello and welcome", [], ["qr"]],
  ['Watermark "Please resize and zip" bottom right', [image], ["watermark"]],
] as [string, File[], string[]][]) {
  test(`local intent retains every step for ${request} (${files.length} files)`, () => {
    const plan = localPlan(request, files);
    expect(plan.map((s) => s.id)).toEqual(expected);
    expect(conflict(files, plan)).toBeUndefined();
  });
}

test("parameters and quoted text remain exact, and repeated edits retain earlier settings", () => {
  expect(localPlan("Resize to 640", [image])[0].p.width).toBe("640");
  expect(
    localPlan("Resize\u00a0to 640 pixels × 360 pixels", [svg])[0].p,
  ).toMatchObject({ width: "640", height: "360" });
  expect(localPlan("Split PDF pages 1, 3-5 then zip", [pdf])[0].p.pages).toBe(
    "1, 3-5",
  );
  expect(
    localPlan('Watermark "Please resize and zip" bottom right', [image])[0].p
      .text,
  ).toBe("Please resize and zip");
  const initial = [
    step("crop", { x: "11", y: "17", width: "100", height: "80" }),
    step("compress", { format: "webp", maxKB: "500", minKB: "50" }),
    step("zip"),
  ];
  const next = directEdit("Actually make that 200 KB", initial)!;
  expect(next[0]).toBe(initial[0]);
  expect(next[1].p).toMatchObject({
    format: "webp",
    maxKB: "200",
    minKB: "50",
  });
  expect(next[2]).toBe(initial[2]);
  expect(
    integrate(
      [step("resize", { width: "640" })],
      localPlan("Resize image", [image]),
      "Resize image",
    )[0].p.width,
  ).toBe("640");
  expect(
    integrate(
      [step("resize", { width: "640" })],
      localPlan("Resize to 800px", [image]),
      "Resize to 800px",
    )[0].p.width,
  ).toBe("800");
  expect(() =>
    directEdit("Actually make that 200 KB", [
      step("compress"),
      step("compress"),
    ]),
  ).toThrow(/Several steps/);
});

test("file-first SVG resize exports the requested JPEG in a ZIP without asking for its width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 742, height: 814 });
  await page.goto("/?workspace");
  await page.locator("input[type=file]").setInputFiles({
    name: "generated-artwork.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="160" height="180" fill="red"/></svg>',
    ),
  });
  await page
    .getByLabel("File instructions")
    .fill("Resize to 800px, convert to JPG and zip");
  await page.getByLabel("Plan request").click();
  const board = page.locator(".flow-board");
  await expect(board.locator("summary")).toHaveCount(3);
  await expect(board.getByLabel("Width (px)")).toHaveValue("800");
  await expect(page.locator(".agent-question")).toHaveCount(0);
  const pending = page.waitForEvent("download");
  await board
    .getByRole("button", { name: "Run & download", exact: true })
    .click();
  const output = unzipSync(readFileSync(await (await pending).path()));
  expect(Object.keys(output)).toEqual(["files/generated-artwork.jpg"]);
  const jpg = Object.values(output)[0];
  expect([...jpg.slice(0, 2)]).toEqual([255, 216]);
  const result = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return {
      width: canvas.width,
      height: canvas.height,
      left: ctx.getImageData(200, 225, 1, 1).data[1],
      right: ctx.getImageData(600, 225, 1, 1).data[1],
    };
  }, Array.from(jpg));
  expect(result).toMatchObject({ width: 800, height: 450 });
  expect(result.left).toBeLessThan(10);
  expect(result.right).toBeGreaterThan(245);
});

test("Verto explains invalid settings and incompatible outputs without guessing a replacement", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?workspace");
  for (const [prompt, reason] of [
    ["Resize to 0px", "positive output width"],
    ["Compress to 0 KB", "positive maximum size"],
    ["Resize to 800px, convert to MP3 and zip", "Clarify “convert to MP3”"],
  ]) {
    await page.getByLabel("File instructions").fill(prompt);
    await page.getByLabel("Plan request").click();
    await expect(page.locator(".agent-question")).toContainText(reason);
    await expect(page.getByText("Yes, use this")).toHaveCount(0);
  }
});

test("Verto's suggested size limit adds compression without replacing the resize", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?workspace");
  await page.getByLabel("File instructions").fill("Resize to 630px");
  await page.getByLabel("Plan request").click();
  await page.getByRole("button", { name: "Under 500 KB", exact: true }).click();
  await expect(page.locator(".flow-board summary")).toHaveCount(2);
  await expect(page.getByLabel("Width (px)")).toHaveValue("630");
  await expect(page.getByLabel("Maximum KB")).toHaveValue("500");
});

test("unclear or incompatible requests cannot quietly become partial plans", () => {
  for (const request of [
    "Resize to 800px and translate the text",
    "Rotate image 90 degrees and send it to my printer",
    "Resize this",
    "Convert to TIFF",
    "Resize to 0px",
  ])
    expect(() => localPlan(request, [image])).toThrow();
  expect(() => localPlan("Turn this into a GIF", [])).toThrow(
    /images or from a video/,
  );
  expect(() => localPlan("Compress PDF to 200 KB", [image])).toThrow(
    /available input/,
  );
  expect(
    containsPrivateInstruction("Protect this PDF with password hunter2"),
  ).toBe(true);
});

for (const ai of [false, true]) {
  test(`clear local plans export the same bytes and unclear requests preserve edits with AI ${ai ? "available" : "unavailable"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((available) => {
      (window as any).vertoModelCalls = 0;
      Object.defineProperty(window, "LanguageModel", {
        value: available
          ? {
              availability: async () => "available",
              create: async () => {
                (window as any).vertoModelCalls += 1;
                return {
                  prompt: async () =>
                    JSON.stringify([{ id: "rotate", p: { degrees: "180" } }]),
                  destroy() {},
                };
              },
            }
          : undefined,
      });
    }, ai);
    await page.goto("/");
    const prompt = page.getByLabel("File instructions");
    const ask = async (text: string) => {
      await prompt.fill(text);
      await page.getByLabel("Plan request").click();
    };
    await ask("Resize to 800px, convert to JPG and zip");
    const board = page.locator(".flow-board");
    await expect(board.locator("summary")).toHaveCount(3);
    expect(await page.evaluate(() => (window as any).vertoModelCalls)).toBe(0);
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 180;
      canvas.getContext("2d")!.fillRect(0, 0, 320, 180);
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator("input[type=file]").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    await ask("also translate the text and rotate 90 degrees");
    await expect(page.locator(".agent-question")).toContainText("Clarify");
    await expect(board.locator("summary")).toHaveCount(3);
    await expect(board.getByLabel("Width (px)")).toHaveValue("800");
    expect(await page.evaluate(() => (window as any).vertoModelCalls)).toBe(0);
    await ask("Use private key confidential-test as input");
    await expect(page.locator(".agent-question")).toBeVisible();
    expect(await page.evaluate(() => (window as any).vertoModelCalls)).toBe(0);
    await ask("step 1 width to 800");
    await expect(page.locator(".agent-question")).toHaveCount(0);
    const pending = page.waitForEvent("download");
    await board
      .getByRole("button", { name: "Run & download", exact: true })
      .click();
    const file = await pending;
    const results = Object.values(unzipSync(readFileSync(await file.path())));
    expect(results).toHaveLength(1);
    expect([...results[0].slice(0, 2)]).toEqual([255, 216]);
    const dimensions = await page.evaluate(async (bytes) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      return [bitmap.width, bitmap.height];
    }, Array.from(results[0]));
    expect(dimensions).toEqual([800, 450]);
  });
}
