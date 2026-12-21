import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { specialties } from "../src/suite-catalog";
test.use({ reducedMotion: "reduce" });
const input = (
  name: string,
  data: string | Uint8Array,
  mimeType = "application/octet-stream",
) => ({ name, buffer: Buffer.from(data), mimeType });

// A single uncompressed strip of 16-bit Bayer mosaic samples.
function dng() {
  const size = 104,
    n = size * size;
  const tags = [
    [256, 4, 1, size],
    [257, 4, 1, size],
    [258, 3, 1, 16],
    [259, 3, 1, 1],
    [262, 3, 1, 32803],
    [271, 2, 5, 320],
    [272, 2, 5, 325],
    [273, 4, 1, 512],
    [277, 3, 1, 1],
    [278, 4, 1, size],
    [279, 4, 1, n * 2],
    [284, 3, 1, 1],
    [33421, 3, 2, 131074],
    [33422, 1, 4, 0x02010100],
    [50706, 1, 4, 1025],
    [50707, 1, 4, 257],
    [50708, 2, 10, 330],
    [50714, 3, 1, 0],
    [50717, 4, 1, 65535],
    [50721, 10, 9, 340],
    [50778, 3, 1, 21],
  ];
  const b = Buffer.alloc(512 + n * 2);
  b.write("II");
  b.writeUInt16LE(42, 2);
  b.writeUInt32LE(8, 4);
  b.writeUInt16LE(tags.length, 8);
  tags.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    b.writeUInt16LE(tag, at);
    b.writeUInt16LE(type, at + 2);
    b.writeUInt32LE(count, at + 4);
    b.writeUInt32LE(value, at + 8);
  });
  b.write("Omni\0Test\0Omni Test\0", 320);
  for (let i = 0; i < 9; i++) {
    b.writeUInt32LE(i % 4 === 0 ? 1 : 0, 340 + 8 * i);
    b.writeUInt32LE(1, 344 + 8 * i);
  }
  for (let i = 0; i < n; i++) b.writeUInt16LE(1000 + i, 512 + 2 * i);
  return b;
}
async function openTool(page: Page, id: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page
    .getByLabel("Search all tools")
    .fill(specialties.find((t) => t.id === id)!.label);
  await page.locator('[data-tool="' + id + '"]').click({ timeout: 6000 });
}
async function exportFile(page: Page) {
  await page
    .getByRole("button", { name: /^(Run tool|Review result)$/ })
    .click({ timeout: 5000 });
  await page
    .locator(".output,[role=alert]")
    .first()
    .waitFor({ timeout: 18000 });
  expect(await page.locator("[role=alert]").allTextContents()).toEqual([]);
  const dl = page.waitForEvent("download");
  await page.locator(".output a[download]").first().click();
  const file = await dl;
  return { b: readFileSync(await file.path()), name: file.suggestedFilename() };
}
for (const { id, inputs } of specialties)
  test("suite export " + id, async ({ page }) => {
    test.skip(
      inputs.includes("video") && !process.env.FFMPEG,
      "Set FFMPEG to generate video",
    );
    let barcode: Buffer | undefined;
    if (id === "barcodeRead") {
      await openTool(page, "barcode");
      barcode = (await exportFile(page)).b;
    }
    await openTool(page, id);
    const img = input(
      "image.png",
      barcode ??
        Buffer.from(
          await page.evaluate(() => {
            const c = document.createElement("canvas");
            c.width = 320;
            c.height = 160;
            const g = c.getContext("2d")!;
            g.fillStyle = "white";
            g.fillRect(0, 0, 320, 160);
            g.fillStyle = "black";
            g.font = "bold 40px Arial";
            g.fillText("HELLO", 50, 90);
            return c.toDataURL().split(",")[1];
          }),
          "base64",
        ),
      "image/png",
    );
    const fixtures: Record<string, ReturnType<typeof input>[]> = {
      from64: [input("image.txt", img.buffer.toString("base64"))],
      svgOpt: [
        input(
          "icon.svg",
          '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><!-- comment --><rect width="16" height="16"/></svg>',
          "image/svg+xml",
        ),
      ],
      jsonFormat: [input("source.json", '{"count":123}')],
      urlCodec: [input("source.txt", "a & b")],
      regex: [input("source.txt", "hello123")],
      minify: [
        input("script.js", "/* hello */ const example = 123;"),
        input("style.css", "body { color: red; }"),
        input("page.html", "<!-- hidden --><b>hello</b>"),
      ],
      timestamp: [input("source.txt", "0")],
      subEdit: [
        input("subs.srt", "1\n00:00:00,500 --> 00:00:01,500\nCaption\n"),
      ],
      docDiff: [
        input("a.txt", "first document"),
        input("b.txt", "second document"),
      ],
      sheetViewer: [input("data.csv", "name,price\nItem,25")],
      hdr: [
        input(
          "light.hdr",
          Buffer.concat([
            Buffer.from("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 2 +X 2\n"),
            Buffer.from(Array(4).fill([200, 95, 34, 128]).flat()),
          ]),
        ),
      ],
      rawPhoto: [input("test.dng", dng())],
    };
    if (inputs[0] === "pdf") {
      const pdf = await PDFDocument.create();
      for (let i = 0; i < 4; i++)
        pdf.addPage([210, 150]).drawText("Page " + (i + 1));
      fixtures[id] = [input("test.pdf", await pdf.save(), "application/pdf")];
    }
    if (inputs[0] === "video")
      fixtures[id] = [
        input(
          "sample.mp4",
          execFileSync(process.env.FFMPEG!, [
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=s=128x96:d=2:r=10",
            "-movflags",
            "frag_keyframe+empty_moov",
            "-f",
            "mp4",
            "pipe:1",
          ]),
          "video/mp4",
        ),
      ];
    if (["stitch", "sprite", "photoSheet"].includes(id))
      fixtures[id] = [img, { ...img, name: "second.png" }];
    if (inputs.length)
      await page.locator("[type=file]").setInputFiles(fixtures[id] ?? [img]);
    const fields: Record<string, Record<string, string>> = {
      wifi: { "Network name": "Local", "Network password": "example" },
      vcard: { "Full name": "Alex", Email: "alex@example.test" },
      invoice: {
        From: "Studio",
        "Issue date": "2026-01-01",
        "Bill to": "Alex",
        "One line per item · description | quantity | price":
          "Print | 2 | 99.99",
      },
    };
    for (const [label, v] of Object.entries(fields[id] ?? {}))
      await page.getByLabel(label, { exact: true }).fill(v, { timeout: 4500 });
    if (id === "subEdit")
      await expect(page.locator("textarea").first()).toHaveValue(/Caption/);
    const { b, name } = await exportFile(page);
    expect(b.length).toBeGreaterThan(0);
    if (name.endsWith(".pdf"))
      expect((await PDFDocument.load(b)).getPageCount()).toBe(
        ["booklet", "nup"].includes(id) ? 2 : 1,
      );
    const checks: Record<string, RegExp> = {
      base64: /^data:image\/png;base64,/,
      svgOpt: /^<svg/,
      urlCodec: /^a%20%26%20b$/,
      jsonFormat: /\n  "count": 123/,
      regex: /123/,
      minify: /const example=123/,
      uuid: /^[\da-f-]{36}$/,
      timestamp: /1970-01-01/,
      handOCR: /HELLO/i,
      subEdit: /Caption/,
      verifyPdf: /No signed/,
      docDiff: /\[\+ second/,
      sheetViewer: /Item,25/,
      barcodeRead: /123456789012/,
    };
    if (checks[id]) expect(b.toString()).toMatch(checks[id]);
    if (name.endsWith(".png")) {
      expect(b.toString("ascii", 1, 4)).toBe("PNG");
      const dims: Record<string, number[]> = {
        from64: [320, 160],
        youtube: [1280, 720],
        social: [1080, 1080],
        hdr: [2, 2],
        avatar: [512, 512],
        stitch: [320, 320],
        gradient: [1080, 1080],
        carousel: [1080, 1080],
      };
      if (dims[id])
        expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual(dims[id]);
    }
    if (id === "cmyk") expect(b.toString("ascii", 0, 2)).toBe("II");
    if (
      id === "rawPhoto" ||
      id === "examPhoto" ||
      id === "passport" ||
      id === "examSign"
    )
      expect(b.readUInt16BE(0)).toBe(0xffd8);
    if (id === "vertical") expect(b.toString("ascii", 4, 8)).toBe("ftyp");
    const counts: Record<string, number> = {
      favicon: 7,
      appIcons: 17,
      responsive: 3,
      carousel: 3,
      minify: 3,
    };
    if (counts[id])
      await expect(page.locator(".output a[download]")).toHaveCount(counts[id]);
  });

test("a generated gradient can feed another suite and return to an image", async ({
  page,
}) => {
  await openTool(page, "gradient");
  for (const name of ["Image to Base64", "Base64 to image"]) {
    await page.getByRole("button", { name: "Add step" }).click();
    await page.getByRole("combobox", { name: "Find a tool to add" }).fill(name);
    await page.getByRole("option", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: "Run all steps" }).click();
  await expect(page.locator(".output").first()).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.locator(".output a[download]").first().click();
  const png = readFileSync(await (await dl).path());
  expect(png.toString("ascii", 1, 4)).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1080);
});
test("pasted JSON validates without a file and invalid JSON shows an error", async ({
  page,
}) => {
  await openTool(page, "jsonFormat");
  const data = page.getByLabel("Paste text or add a file");
  await data.fill("invalid");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await data.fill('{"ok":true}');
  const { b } = await exportFile(page);
  expect(JSON.parse(b.toString())).toEqual({ ok: true });
});

test("a generated CMYK TIFF round trips into a usable RGB PNG", async ({
  page,
}) => {
  await openTool(page, "gradient");
  await page.getByLabel("Width (px)").fill("100");
  await page.getByLabel("Height (px)").fill("50");
  const source = await exportFile(page);
  await openTool(page, "cmyk");
  await page
    .locator("[type=file]")
    .setInputFiles(input(source.name, source.b, "image/png"));
  const separated = await exportFile(page);
  await openTool(page, "cmyk");
  await page
    .locator("[type=file]")
    .setInputFiles(input(separated.name, separated.b, "image/tiff"));
  await page.getByRole("combobox", { name: "Output", exact: true }).click();
  await page.getByRole("option", { name: "RGB PNG" }).click();
  const back = await exportFile(page);
  const error = await page.evaluate(
    async ([before, after]) => {
      async function pixels(encoded: string) {
        const image = new Image();
        image.src = "data:image/png;base64," + encoded;
        await image.decode();
        const c = document.createElement("canvas").getContext("2d")!;
        c.drawImage(image, 0, 0);
        return c.getImageData(0, 0, 100, 50).data;
      }
      const a = await pixels(before),
        b = await pixels(after);
      return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    },
    [source.b.toString("base64"), back.b.toString("base64")],
  );
  expect(error).toBeLessThanOrEqual(1);
});
test("spreadsheet editor displays values and supports a CSV export", async ({
  page,
}) => {
  const { workbook } = await import("../src/workbook");
  await openTool(page, "sheetViewer");
  await page.locator("[type=file]").setInputFiles(
    input(
      "values.xlsx",
      workbook([
        ["Name", "Units"],
        ["Pen", "10"],
      ]),
    ),
  );
  await expect(page.getByRole("table")).toContainText("Pen");
  expect((await exportFile(page)).b.toString()).toContain("Pen,10");
});
