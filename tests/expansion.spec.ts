import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { workbook } from "../src/workbook";
import { expansion } from "../src/expansion";
import { parseGIF } from "gifuct-js";
const input = (
  name: string,
  data: string | Uint8Array,
  mimeType = "application/octet-stream",
) => ({ name, buffer: Buffer.from(data), mimeType });
const ff = (...args: string[]) =>
  execFileSync(process.env.FFMPEG!, ["-loglevel", "error", ...args, "pipe:1"]);
test.use({ reducedMotion: "reduce" });
for (const { id, group, label } of expansion)
  test("export " + id, async ({ page }) => {
    const media =
      ["Audio", "Videos"].includes(group) ||
      (id.startsWith("g") && group === "GIFs");
    test.skip(media && !process.env.FFMPEG, "Set FFMPEG to generate fixtures");
    const outside: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("example.invalid")) outside.push(r.url());
    });
    await page.goto("/");
    const img = input(
      "image.png",
      Buffer.from(
        await page.evaluate(() => {
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 160;
          const g = c.getContext("2d")!;
          g.fillStyle = "white";
          g.fillRect(0, 0, 320, 160);
          g.fillStyle = "red";
          g.fillRect(1, 1, 40, 30);
          g.fillStyle = "black";
          g.font = "bold 40px Arial";
          g.fillText("HELLO", 50, 90);
          return c.toDataURL().split(",")[1];
        }),
        "base64",
      ),
      "image/png",
    );
    let files = [img];
    if (
      [
        "collage",
        "compareImages",
        "makeWebp",
        "makeApng",
        "duplicates",
      ].includes(id)
    )
      files.push({ ...img, name: "second.png" });
    if (group === "PDFs") {
      const d = await PDFDocument.create(),
        sheet = d.addPage([320, 160]);
      sheet.drawText("SECRET", { x: 10, y: 110, size: 20 });
      sheet.drawImage(await d.embedPng(img.buffer), {
        x: 0,
        y: 0,
        width: 160,
        height: 80,
      });
      if (id === "fill")
        d.getForm()
          .createTextField("Name")
          .addToPage(sheet, { x: 40, y: 60, width: 200, height: 32 });
      if (id === "blank") d.addPage([320, 160]);
      files = [input("sample.pdf", await d.save(), "application/pdf")];
      if (id === "pdfCompare") files.push({ ...files[0], name: "other.pdf" });
    }
    if (group === "Documents") {
      const doc: Record<string, ReturnType<typeof input>> = {
        mdPDF: input("sample.md", "# Hello\n\n**Text**"),
        htmlPDF: input("sample.html", "<h1>Hello</h1>"),
        htmlImage: input(
          "page.html",
          '<p>Hello</p><script>throw 1</script><img src="https://example.invalid/leak">',
        ),
        csvExcel: input("a.csv", 'name,value\n"test, 2",3'),
        excelCsv: input(
          "a.xlsx",
          workbook([
            ["name", "value"],
            ["a", "2"],
          ]),
        ),
        jsonCsv: input("a.json", '[{"name":"a","value":2}]'),
        csvJson: input("a.csv", 'name,value\n"test, 2",3'),
      };
      files = [doc[id]];
    }
    if (media) {
      const audio = ["-f", "lavfi", "-i", "sine=frequency=440:duration=2.2"];
      const video = [
        "-f",
        "lavfi",
        "-i",
        id === "vReverse"
          ? "color=red:s=960x540:r=50:d=2.2,drawbox=color=blue:t=fill:enable='gte(t,1.1)'"
          : "testsrc2=s=160x120:r=5:d=2.2",
      ];
      if (group === "GIFs")
        files = [input("sample.gif", ff(...video, "-f", "gif"), "image/gif")];
      else if (group === "Audio")
        files = [
          input("tone.wav", ff(...audio, "-ac", "2", "-f", "wav"), "audio/wav"),
        ];
      else {
        const sub = input(
          "text.srt",
          "1\n00:00:00,000 --> 00:00:01,000\nHello\n",
        );
        const buffer =
          id === "vExtractSub"
            ? execFileSync(
                process.env.FFMPEG!,
                [
                  "-loglevel",
                  "error",
                  ...video,
                  "-f",
                  "srt",
                  "-i",
                  "pipe:0",
                  "-c:s",
                  "mov_text",
                  "-movflags",
                  "frag_keyframe+empty_moov",
                  "-f",
                  "mp4",
                  "pipe:1",
                ],
                { input: sub.buffer },
              )
            : ff(
                ...video,
                ...audio,
                "-movflags",
                "frag_keyframe+empty_moov",
                "-f",
                "mp4",
              );
        files = [input("video.mp4", buffer, "video/mp4")];
        if (id === "vSub") files.push(sub);
        if (["vMix", "vReplace"].includes(id))
          files.push(
            input("tone.mp3", ff(...audio, "-f", "mp3"), "audio/mpeg"),
          );
      }
    }
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    await page.getByLabel("Search all tools").fill(label);
    await page.locator('[data-tool="' + id + '"]').click({ timeout: 4000 });
    await page.locator("[type=file]").setInputFiles(files);
    if (id === "secureZip")
      await page.getByLabel("Archive password").fill("local-test");
    if (id === "fill")
      await page.getByLabel("Name", { exact: true }).fill("Avery");
    if (id === "gEdit")
      await page.getByLabel("Frame numbers in order").fill("2,1");
    if (id === "gLoop") await page.getByLabel(/Repeats/).fill("4");
    if (id === "aEq")
      await page.getByLabel("Bass (dB)", { exact: true }).fill("4");
    const run = page.getByRole("button", { name: "Run tool" });
    expect(await page.locator("[role=alert]").allTextContents()).toEqual([]);
    await run.click({ timeout: 4000 });
    await page
      .locator(".output,[role=alert]")
      .first()
      .waitFor({ timeout: 20000 });
    expect(await page.locator("[role=alert]").allTextContents()).toEqual([]);
    const dl = page.waitForEvent("download");
    await page.locator(".output a[download]").first().click();
    const file = await dl,
      b = readFileSync(await file.path()),
      name = file.suggestedFilename();
    expect(b.length).toBeGreaterThan(12);
    if (name.endsWith(".pdf")) {
      const doc = await PDFDocument.load(b);
      expect(doc.getPageCount()).toBe(1);
      if (id === "pdfA")
        await file.saveAs(test.info().outputPath("archive.pdf"));
      if (id === "fill")
        expect(doc.getForm().getTextField("Name").getText()).toBe("Avery");
      if (id === "pdfCrop") expect(doc.getPage(0).getWidth()).toBe(120);
      if (id === "pageSize") expect(doc.getPage(0).getWidth()).toBe(595);
      if (id === "pdfInfo") expect(doc.getTitle()).toBe("Untitled");
      if (["searchable", "redact"].includes(id)) {
        const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const task = getDocument({ data: new Uint8Array(b) });
        const pdf = await task.promise;
        const words = (await (await pdf.getPage(1)).getTextContent()).items
          .map((i) => ("str" in i ? i.str : ""))
          .join("");
        if (id === "redact") expect(words).toBe("");
        else expect(words.length).toBeGreaterThan(2);
        await task.destroy();
      }
    }
    if (name.endsWith(".gif")) {
      const parsed = parseGIF(b);
      expect(parsed.frames.filter((x) => "image" in x).length).toBe(
        id === "gEdit" ? 2 : 11,
      );
      if (id === "gRotate") expect(parsed.lsd.width).toBe(120);
    }
    if (id === "htmlImage") {
      expect(outside).toEqual([]);
      expect(
        await page.evaluate(
          async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            const c = document.createElement("canvas");
            c.width = image.width;
            c.height = image.height;
            const ctx = c.getContext("2d")!;
            ctx.drawImage(image, 0, 0);
            return ctx
              .getImageData(0, 0, c.width, c.height)
              .data.some((v, i) => i % 4 === 0 && v < 90);
          },
          "data:image/png;base64," + b.toString("base64"),
        ),
      ).toBe(true);
    }
    if (["makeApng", "makeWebp", "gWebp"].includes(id)) {
      const count = await page.evaluate(
        async ([raw, type]) => {
          const decoder = new (window as any).ImageDecoder({
            data: Uint8Array.from(atob(raw), (s) => s.charCodeAt(0)),
            type,
          });
          await decoder.tracks.ready;
          const n = decoder.tracks.selectedTrack.frameCount;
          const { image } = await decoder.decode({ frameIndex: n - 1 });
          image.close();
          decoder.close();
          return n;
        },
        [b.toString("base64"), id === "makeApng" ? "image/png" : "image/webp"],
      );
      expect(count).toBe(id === "gWebp" ? 11 : 2);
    }
    if (id === "makeApng") expect(b.includes(Buffer.from("acTL"))).toBe(true);
    if (name.endsWith(".webp"))
      expect(b.includes(Buffer.from("ANMF"))).toBe(true);
    if (id === "sample") expect(JSON.parse(b.toString()).hex).toBe("#ffffff");
    if (id === "vector") expect(b.toString()).toContain("<path");
    if (id === "tiles") await expect(page.locator(".output")).toHaveCount(4);
    if (id === "dpi") expect(b.readUInt32BE(b.indexOf("pHYs") + 4)).toBe(11811);
    if (id === "vExtractSub") expect(b.toString()).toContain("Hello");
    if (id === "vReverse") {
      const colors = execFileSync(
        process.env.FFMPEG!,
        [
          "-loglevel",
          "error",
          "-i",
          "pipe:0",
          "-vf",
          "scale=1:1",
          "-pix_fmt",
          "rgb24",
          "-f",
          "rawvideo",
          "pipe:1",
        ],
        { input: b },
      );
      expect(colors.length / 3).toBeCloseTo(110, -1);
      expect(colors[2]).toBeGreaterThan(200);
      expect(colors.at(-3)).toBeGreaterThan(200);
    }
    if (id === "vInfo")
      expect(JSON.parse(b.toString()).streams[0].width).toBe(160);
    if (id === "csvJson")
      expect(JSON.parse(b.toString())[0].name).toBe("test, 2");
    if (id === "csvExcel")
      expect(unzipSync(b)["xl/worksheets/sheet1.xml"]).toBeTruthy();
    if (id === "slides")
      expect(unzipSync(b)["ppt/slides/slide1.xml"]).toBeTruthy();
    if (id === "duplicates")
      expect(JSON.parse(b.toString()).duplicates[0].files).toHaveLength(2);
    if (id === "typeDetect")
      expect(JSON.parse(b.toString()).detected).toBe("png");
    if (id === "secureZip") {
      const { ZipReader, Uint8ArrayReader, Uint8ArrayWriter } =
        await import("@zip.js/zip.js");
      const reader = new ZipReader(new Uint8ArrayReader(b), {
        useWebWorkers: false,
      });
      const [item] = await reader.getEntries();
      expect(item.encrypted).toBeTruthy();
      expect(
        Buffer.from(
          await item.getData!(new Uint8ArrayWriter(), {
            password: "local-test",
          }),
        ),
      ).toEqual(img.buffer);
      await reader.close();
    }
  });

test("directory finds existing conversions by task and opens both video to GIF steps", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  const search = page.getByLabel("Search all tools");
  await search.fill("Extract text from PDF");
  await expect(page.locator('[data-tool="text"]')).toBeVisible();
  await search.fill("Video to image sequence");
  await expect(page.locator('[data-tool="vFrames"]')).toBeVisible();
  await search.fill("Video to GIF");
  await page.getByRole("button", { name: "Video to GIF", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Extract frames" }),
  ).toBeVisible();
  await expect(page.locator(".studio-body")).toContainText("Create GIF");
  await expect(
    page.getByRole("button", { name: "Run all steps" }),
  ).toBeEnabled();
});

test("a protected archive needs a password and never stores it in bookmarks", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.getByLabel("Search all tools").fill("Password-protected ZIP");
  await page.locator('[data-tool="secureZip"]').click();
  await page
    .locator("[type=file]")
    .setInputFiles([input("draft.txt", "draft")]);
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.getByRole("alert")).toContainText("Archive password");
  await page.getByLabel("Archive password").fill("do-not-save-123");
  await page
    .getByRole("button", { name: "Bookmark tool", exact: true })
    .click();
  const stored = await page.evaluate(() =>
    localStorage.getItem("omniverto.bookmarks"),
  );
  expect(stored).toContain("secureZip");
  expect(stored).not.toContain("do-not-save-123");
});
