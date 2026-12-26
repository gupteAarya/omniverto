import { test, expect, type Page } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { zipSync, unzipSync, strToU8 } from "fflate";
import { toolPath } from "../src/tool-routes";
import { localPlan } from "../src/agent";
import { reusableStep } from "../src/reuse";
import { branches, editOutputs } from "../src/extras/versions";
import { extras } from "../src/extras/catalog";

test.use({ reducedMotion: "reduce" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const open = (page: Page, id: string) => page.goto("/" + toolPath(id));
const input = (page: Page) => page.locator("input[type=file]").first();
async function png(page: Page) {
  const b = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 200;
    const g = c.getContext("2d")!;
    g.fillStyle = "white";
    g.fillRect(0, 0, 300, 200);
    g.fillStyle = "#1166dd";
    g.fillRect(20, 20, 260, 160);
    for (let i = 0; i < 130; i++) {
      g.fillStyle = "#ffd700";
      g.fillRect(20 + 2 * i, 70, 1, 60);
    }
    return c.toDataURL().split(",")[1];
  });
  return {
    name: "example.png",
    mimeType: "image/png",
    buffer: Buffer.from(b, "base64"),
  };
}
async function getDownload(page: Page, label: string) {
  const next = page.waitForEvent("download", { timeout: 8000 });
  await button(page, label).click();
  const d = await next;
  return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) };
}
test("Verto recognises independent destinations, sizes and formats without changing ordinary plans", () => {
  expect(
    localPlan(
      "Resize to 800px then export as JPG and WebP and zip",
      [],
      "image",
    ).map((s) => s.id),
  ).toEqual(["resize", "versions", "zip"]);
  expect(localPlan("phone mockup", [], "image")[0].p.layout).toEqual("Phone");
  for (const { label, id } of extras)
    expect(localPlan(label, [])[0].id, label).toEqual(id);
  for (const [prompt, n] of [
    [
      "Make this photo suitable for LinkedIn, Instagram, a passport application and my website.",
      4,
    ],
    ["Convert to JPG and WebP", 2],
    ["Create 200px PNG and 900px JPG", 2],
    ["Outputs: resize to 300px then convert to JPG | convert to WebP", 2],
  ] as const) {
    const planned = localPlan(prompt, [], "image");
    expect(planned[0].id, prompt).toBe("versions");
    expect(branches(planned[0].p)).toHaveLength(n);
  }
  expect(
    localPlan("Resize to 800px, convert to JPG and zip", [], "image").map(
      (s) => s.id,
    ),
  ).toEqual(["resize", "convert", "zip"]);
});
test("Verto edits one version at a time and bookmarks preserve only safe settings", () => {
  const plan = localPlan("Create 120px PNG and 300px JPG and zip", [], "image");
  const added = editOutputs("Add a WebP version", plan, "image")!;
  expect(added[1].id).toBe("zip");
  expect(branches(added[0].p).map((b) => b.steps.at(-1)?.p.format)).toEqual([
    "png",
    "jpg",
    "webp",
  ]);
  const changed = editOutputs("Change output 2 to 480px PNG", added, "image")!;
  const removed = editOutputs("Remove output 1", changed, "image")!;
  const saved = branches(reusableStep(removed[0]).p);
  expect(saved.map((s) => s.label)).toEqual(["Version 1", "Version 2"]);
  expect(saved[0].steps[0].p.width).toBe("480");
  expect(
    branches(localPlan("Convert to MP4 and MP3", [], "video")[0].p)[1].steps[0]
      .id,
  ).toEqual("vAudio");
});
test("Verto outputs use original dimensions, respect edited labels and bundle together", async ({
  page,
}, info) => {
  await page.goto("/?workspace");
  await input(page).setInputFiles(await png(page));
  await page
    .getByLabel("File instructions")
    .fill("Create 120px PNG and 240px PNG");
  await page.getByLabel("Plan request").click();
  await page.getByLabel("Output 1 name").fill("Small");
  await page.getByLabel("Output 2 name").fill("Large");
  await button(page, "Check size").click();
  await expect(page.getByText(/2 files .*before ZIP/)).toBeVisible();
  const settings = page.locator(".version-row summary").first();
  expect((await settings.boundingBox())!.height).toBeLessThan(60);
  await page.screenshot({ path: info.outputPath("versions.png") });
  await button(page, "Run tool").click();
  await expect(page.locator(".output a[download]")).toHaveCount(2);
  await page.getByLabel("Output filename").first().fill("Tiny");
  await button(page, "Bundle ZIP").click();
  await expect(page.locator('.output a[download$=".zip"]')).toBeVisible();
  await page.getByLabel("Output filename").fill("All versions");
  const pending = page.waitForEvent("download");
  await page.locator('.output a[download="All versions.zip"]').click();
  const set = unzipSync(readFileSync(await (await pending).path()));
  for (const [stem, width] of [
    ["Tiny", 120],
    ["Large", 240],
  ] as const) {
    const path = Object.keys(set).find((k) => k.startsWith("files/" + stem))!;
    expect(Buffer.from(set[path]).readUInt32BE(16)).toBe(width);
  }
});
test("copy, rename, estimate and undo a resize", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "resize");
  await input(page).setInputFiles(await png(page));
  const width = page.getByLabel("Width (px)", { exact: true });
  const original = await width.inputValue();
  await width.fill("160");
  await button(page, "Undo").click();
  await expect(width).toHaveValue(original);
  await button(page, "Redo").click();
  await expect(width).toHaveValue("160");
  await page.getByLabel("Output filename").fill("My photo.png");
  await expect(page.locator(".export-options small")).toContainText(/B/);
  await button(page, "Copy result").click();
  await expect(button(page, "Copied")).toBeVisible();
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    return (await createImageBitmap(await item.getType("image/png"))).width;
  });
  expect(copied).toBe(160);
  const out = await getDownload(page, "Download PNG");
  expect(out.name).toBe("My photo.png");
  expect(out.bytes.readUInt32BE(16)).toBe(160);
  await page.screenshot({ path: info.outputPath("export.png") });
});
test("Screenshot redactions cover the source and redos restore the mask", async ({
  page,
}, info) => {
  await open(page, "screenshot");
  await input(page).setInputFiles(await png(page));
  await button(page, "Redact").click();
  const pixel = () =>
    page
      .locator(".shot-art canvas")
      .evaluate((c: HTMLCanvasElement) =>
        Array.from(c.getContext("2d")!.getImageData(99, 90, 1, 1).data),
      );
  expect(await pixel()).toEqual([22, 23, 34, 255]);
  await page.keyboard.press("Control+z");
  expect(await pixel()).not.toEqual([22, 23, 34, 255]);
  await page.keyboard.press("Control+Shift+z");
  expect(await pixel()).toEqual([22, 23, 34, 255]);
  await button(page, "Arrow").click();
  await page.getByLabel("Dashed").check();
  await button(page, "Number").click();
  await button(page, "Magnify").click();
  await button(page, "Pen").click();
  const box = (await page.locator(".shot-art").boundingBox())!;
  await page.mouse.move(box.x + 24, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + 145, box.y + 80, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".shot-bound")).toHaveCount(5);
  await page.screenshot({ path: info.outputPath("annotations.png") });
  const output = await getDownload(page, "Download PNG");
  expect(
    await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(
        await (await fetch("data:image/png;base64," + data)).blob(),
      );
      const ctx = new OffscreenCanvas(300, 200).getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0);
      return Array.from(ctx.getImageData(99, 90, 1, 1).data);
    }, output.bytes.toString("base64")),
  ).toEqual([22, 23, 34, 255]);
});
test("mosaic, automatic margin trim and device mockups render on mobile", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "mosaic");
  const file = await png(page);
  await input(page).setInputFiles(file);
  await button(page, "Mosaic").click();
  await expect(page.locator(".shot-bound")).toHaveCount(1);
  await getDownload(page, "Download PNG");
  await open(page, "beautify");
  await input(page).setInputFiles(file);
  const { bytes } = await getDownload(page, "Download PNG");
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([356, 256]);
  await open(page, "mockup");
  await input(page).setInputFiles(file);
  for (const device of ["Phone", "Desktop", "Print", "Browser", "Laptop"]) {
    await button(page, device).click();
    await expect(page.locator(".shot-art canvas")).toBeVisible();
  }
  await page.screenshot({ path: info.outputPath("mockup.png") });
  const laptop = await getDownload(page, "Download PNG");
  expect(laptop.bytes.readUInt32BE(16)).toEqual(1600);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("ZIP explorer extracts one entry by path, preserves empty files and rejects unsafe paths", async ({
  page,
}) => {
  await open(page, "zipExplorer");
  const zip = (entries: Record<string, Uint8Array>) => ({
    name: "samples.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(entries)),
  });
  await input(page).setInputFiles(
    zip({
      "a/sample.txt": strToU8("first"),
      "b/sample.txt": strToU8("second"),
      "empty.txt": new Uint8Array(),
    }),
  );
  expect(
    (await getDownload(page, "Download b/sample.txt")).bytes.toString(),
  ).toEqual("second");
  expect((await getDownload(page, "Download empty.txt")).bytes.length).toBe(0);
  await button(page, "Clear selection").click();
  await button(page, "Select a/sample.txt").click();
  await button(page, "Run tool").click();
  await expect(page.locator(".output pre")).toHaveText("first");
  await open(page, "zipExplorer");
  await input(page).setInputFiles(zip({ "../root.txt": strToU8("bad") }));
  await expect(page.getByRole("alert")).toContainText(
    /Unsafe (ZIP path|filename)/,
  );
});
test("choose folder retains relative paths and file sizes rank largest first", async ({
  page,
}, info) => {
  const dir = info.outputPath("photos");
  mkdirSync(dir + "/nested", { recursive: true });
  writeFileSync(dir + "/nested/a.txt", "hello");
  writeFileSync(dir + "/b.txt", "12");
  await open(page, "folderTree");
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Choose folder").click();
  await (await chooser).setFiles(dir);
  await expect(page.locator(".extra-list pre")).toContainText("nested/");
  expect((await getDownload(page, "Download TXT")).bytes.toString()).toContain(
    "a.txt",
  );
  await open(page, "fileSizes");
  await input(page).setInputFiles([dir + "/b.txt", dir + "/nested/a.txt"]);
  const { bytes } = await getDownload(page, "Download CSV");
  expect(bytes.toString().split("\r\n")[1]).toContain('"a.txt",5,71.43');
});
test("keyword search preserves only matching PDF pages", async ({ page }) => {
  const file = await PDFDocument.create();
  for (const [i, word] of ["Keep", "Skip", "keep"].entries())
    file.addPage([200 + i, 300]).drawText(word, { x: 12, y: 120 });
  await open(page, "pdfKeyword");
  await input(page).setInputFiles({
    name: "doc.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await file.save()),
  });
  await page.getByLabel("Find text").fill("keep");
  await expect(page.getByText("2 matching pages")).toBeVisible();
  const { bytes } = await getDownload(page, "Download PDF");
  expect(
    (await PDFDocument.load(bytes)).getPages().map((p) => p.getWidth()),
  ).toEqual([200, 202]);
});
test("silence detector identifies quiet intervals and trims only selected audio", async ({
  page,
}) => {
  const buf = Buffer.alloc(44 + 16000 * 2);
  buf.write("RIFF");
  buf.writeUInt32LE(buf.length - 8, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(16000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(32000, 40);
  for (let i = 0; i < 16000; i++)
    if (i < 4000 || i > 11999)
      buf.writeInt16LE(Math.round(12000 * Math.sin(i / 8)), 44 + 2 * i);
  await open(page, "silence");
  await input(page).setInputFiles({
    name: "input.wav",
    mimeType: "audio/wav",
    buffer: buf,
  });
  await expect(button(page, "Listen")).toBeVisible();
  expect((await getDownload(page, "Download CSV")).bytes.toString()).toMatch(
    /0\.5\d+,1\.\d+,0?\.?\d+/,
  );
  await page.getByRole("combobox", { name: "Output", exact: true }).click();
  await page.getByRole("option", { name: "Trim to WAV" }).click();
  const { bytes } = await getDownload(page, "Download WAV");
  expect(bytes.readUInt32LE(40) / bytes.readUInt32LE(28)).toBeCloseTo(1, 1);
});

test("batch size measures both files and the output name applies to the ZIP", async ({
  page,
}) => {
  await open(page, "resize");
  const sample = await png(page);
  await input(page).setInputFiles([sample, { ...sample, name: "second.png" }]);
  await page.getByLabel("Width (px)", { exact: true }).fill("160");
  await button(page, "Check size").click();
  await expect(page.locator(".export-options small")).toContainText(
    "Before ZIP",
  );
  await page.getByLabel("Output filename").fill("Photos");
  const zip = await getDownload(page, "Download ZIP");
  expect(zip.name).toBe("Photos.zip");
  expect(Object.keys(unzipSync(zip.bytes))).toHaveLength(2);
});
