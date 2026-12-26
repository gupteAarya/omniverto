import { groups } from "../src/directory";
import { catalog } from "../src/tools";
import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { zipSync, unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.log("page error", e.message));
  await page.goto("/");
});
async function openDirectory(page) {
  await page.getByRole("button", { name: "All tools", exact: true }).click();
}
async function fixture(page) {
  return {
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 600;
        c.height = 320;
        const g = c.getContext("2d")!;
        g.fillStyle = "white";
        g.fillRect(0, 0, 600, 320);
        g.fillStyle = "black";
        g.font = "bold 70px Arial";
        g.fillText("ALL TOOLS", 35, 165);
        return c.toDataURL().split(",")[1];
      }),
      "base64",
    ),
  };
}
async function result(page) {
  await page
    .getByRole("button", { name: /^(Run tool|Run all steps|Review result)$/ })
    .click();
  await page
    .locator(".output,[role=alert]")
    .first()
    .waitFor({ timeout: 23000 });
  expect(await page.locator("[role=alert]").allTextContents()).toEqual([]);
  const download = page.waitForEvent("download");
  await page.locator("a[download]").first().click();
  const b = readFileSync(await (await download).path());
  expect(b.length).toBeGreaterThan(0);
  return b;
}
test("workflow", async ({ page }) => {
  await page
    .locator("[type=file]")
    .setInputFiles([await fixture(page), await fixture(page)]);
  await page
    .getByLabel("File instructions")
    .fill(
      "Resize to 300 pixels wide, convert to JPG under 100 KB, rename them product-1 and zip everything",
    );
  await page.getByLabel("Plan request").click();
  const files = unzipSync(await result(page));
  expect(Object.keys(files)).toEqual([
    "files/product-1.jpg",
    "files/product-2.jpg",
  ]);
  const a = files["files/product-1.jpg"];
  expect(a.length).toBeLessThanOrEqual(100000);
  expect(
    await page.evaluate(async (arr) => {
      const b = await createImageBitmap(new Blob([new Uint8Array(arr)]));
      return [b.width, b.height];
    }, Array.from(a)),
  ).toEqual([300, 160]);
});
for (const [i, label] of [
  "Convert",
  "Compress",
  "Merge PDF",
  "Resize",
  "Remove background",
  "Extract text",
  "Split PDF",
  "Crop",
  "Rotate",
  "Watermark",
  "Images to PDF",
  "Sign PDF",
  "Trim video",
  "Create GIF",
  "Unzip",
  "Scan",
  "Rename",
  "QR code",
  "Create ZIP",
  "Inspect",
  "PDF to images",
].entries()) {
  test(label, async ({ page }) => {
    const sample = await fixture(page);
    let files = [sample];
    if ([2, 6, 11, 20].includes(i)) {
      const d = await PDFDocument.create();
      d.addPage([400, 500]).drawText("Sample");
      d.addPage([400, 500]);
      files = [
        {
          name: "file.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from(await d.save()),
        },
      ];
    }
    if ([2, 10, 13].includes(i)) files.push(files[0]);
    if (i === 14)
      files = [
        {
          name: "data.zip",
          mimeType: "application/zip",
          buffer: Buffer.from(zipSync({ "a.txt": new Uint8Array([65]) })),
        },
      ];
    if (i === 12) {
      test.skip(
        !process.env.FFMPEG,
        "Set FFMPEG to a local ffmpeg executable for silent fixture",
      );
      files = [
        {
          name: "test.mp4",
          mimeType: "video/mp4",
          buffer: execFileSync(process.env.FFMPEG!, [
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=red:s=80x60:d=6",
            "-movflags",
            "frag_keyframe+empty_moov",
            "-f",
            "mp4",
            "pipe:1",
          ]),
        },
      ];
    }
    await openDirectory(page);
    if (i !== 17) await page.locator("[type=file]").setInputFiles(files);
    await page
      .locator(
        '[data-tool="' +
          "convert compress merge resize remove text split crop rotate watermark pdf sign trim gif unzip scan rename qr zip inspect render".split(
            " ",
          )[i] +
          '"]',
      )
      .click();
    if (i === 11 || i === 17)
      await page.locator(".fields input").first().fill("Sample");
    const b = await result(page);
    if ([2, 6, 10, 11].includes(i))
      expect((await PDFDocument.load(b)).getPageCount()).toBe(
        i === 2 ? 4 : i === 6 ? 1 : 2,
      );
    if (i === 5) expect(b.toString()).toContain("TOOLS");
    if (i === 13) expect(b.subarray(0, 3).toString()).toBe("GIF");
    if (i === 14) expect(b.toString()).toBe("A");
  });
}
test("small screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
});
test("desktop layout", async ({ page }) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: "test-results/home.png" });
});
test("rejects invalid crop", async ({ page }) => {
  await page.locator("[type=file]").setInputFiles(await fixture(page));
  await openDirectory(page);
  await page.locator("[data-tool=crop]").click();
  await page.getByLabel("Width (px)").fill("900");
  await page.getByRole("button", { name: "Download PNG", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Crop exceeds");
});
test("extension instruction handoff and local AI contract", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({
          prompt: async () =>
            JSON.stringify([{ id: "resize", p: { width: "435" } }]),
          destroy: () => {},
        }),
      },
    }),
  );
  await page.goto(
    "/index.html#Make%20my%20picture%20suitable%20for%20a%20tight%20layout",
  );
  await expect(page.getByLabel("File instructions")).toHaveValue(
    "Make my picture suitable for a tight layout",
  );
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On-device AI" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("Plan request").click();
  await page.getByText("Yes, use this").click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("435");
});
test("malformed archive rejected", async ({ page }) => {
  await page.locator("[type=file]").setInputFiles({
    name: "broken.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("bad"),
  });
  await openDirectory(page);
  await page.locator("[data-tool=unzip]").click();
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.getByRole("alert")).toContainText("Choose a ZIP");
});
test("PDF compression under a byte limit", async ({ page }) => {
  const doc = await PDFDocument.create();
  doc.addPage([400, 400]).drawText("PDF demo");
  await doc.attach(
    new Uint8Array(300000).map(() => Math.random() * 255),
    "noise.bin",
  );
  await page.locator("[type=file]").setInputFiles({
    name: "input.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  });
  await openDirectory(page);
  await page.locator("[data-tool=pdfCompress]").click();
  const b = await result(page);
  expect(b.length).toBeLessThanOrEqual(200000);
  expect((await PDFDocument.load(b)).getPageCount()).toBe(1);
});
test("toolbar opens the panel and Send selection to Verto passes only the selected text", async ({
  page,
}) => {
  // Exercise the current service worker -> side panel -> app handoff.
  await page.addInitScript(() => {
    const w = window as any;
    const noop = () => {};
    const event = { addListener: noop, removeListener: noop };
    Object.assign(w.chrome, {
      action: { onClicked: { addListener: (cb: unknown) => (w.toolbar = cb) } },
      contextMenus: {
        onClicked: {
          hasListener: () => false,
          addListener: (cb: unknown) => (w.menu = cb),
        },
      },
      commands: { onCommand: event },
      runtime: {
        onInstalled: event,
        onMessage: event,
        getURL: (path: string) => location.origin + "/" + path,
      },
      permissions: { onAdded: event, contains: async () => true },
      sidePanel: {
        open: ({ windowId }: { windowId: number }) => (w.panel = windowId),
      },
      windows: { getCurrent: async () => ({ id: 7 }) },
      tabs: {
        query: async () => [{ id: 1 }],
        create: ({ url }: { url: string }) => (w.newTab = url),
      },
      storage: {
        onChanged: event,
        local: { set: noop },
        session: {
          set: (value: unknown) =>
            sessionStorage.setItem("requests", JSON.stringify(value)),
          get: async () =>
            JSON.parse(sessionStorage.getItem("requests") || "{}"),
          remove: () => sessionStorage.removeItem("requests"),
        },
      },
    });
  });
  await page.reload();
  await page.addScriptTag({
    content: readFileSync("dist/extension.js", "utf8"),
  });
  const selected = "Resize to 800px, convert to JPG and zip";
  const state = await page.evaluate((selectionText) => {
    const w = window as any;
    const tab = { id: 1, windowId: 7 };
    w.toolbar(tab);
    const panel = w.panel,
      requests = sessionStorage.getItem("requests");
    w.menu({ menuItemId: "plan", selectionText }, tab);
    return { panel, requests };
  }, selected);
  expect(state).toEqual({ panel: 7, requests: null });
  const request = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem("requests")!)["request-7"],
  );
  expect(request).toEqual({
    tool: "plan",
    tabId: 1,
    text: selected,
    time: expect.any(Number),
  });
  // The unpacked extension test exercises panel messaging and one-time prompt consumption.
});
test("inline workflow and file chips", async ({ page }) => {
  await page
    .locator("[type=file]")
    .setInputFiles([
      await fixture(page),
      { ...(await fixture(page)), name: "photo.png" },
    ]);
  await expect(page.locator(".dock .filelist .line")).toHaveCount(2);
  await page
    .getByLabel("File instructions")
    .fill(
      "Resize to 800px, convert to JPG under 200 KB, rename them product-1 and zip",
    );
  await page.getByLabel("Plan request").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".workflow summary")).toHaveCount(4);
  await page.waitForTimeout(750);
  await page.screenshot({ path: "test-results/workflow.png" });
  await page.setViewportSize({ width: 375, height: 720 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/phone.png" });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
  await page.getByLabel("Remove file").first().click();
  await expect(page.locator(".dock .line")).toHaveCount(1);
  await expect(page.getByLabel("Width (px)")).toBeVisible();
  await page.getByLabel("Width (px)").fill("900");
  await expect(page.locator("summary").first()).toContainText("900");
});
test("streams registered steps before completion", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({
          async *promptStreaming() {
            yield '[{"id":"rename","p":{"pattern":"demo-{index}"}},';
            await new Promise(
              (resolve) => ((window as any).finishPlan = resolve),
            );
            yield '{"id":"zip","p":{}}]';
          },
          destroy() {},
        }),
      },
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On-device AI" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("File instructions").fill("Prepare a named bundle");
  await page.getByLabel("Plan request").click();
  await expect(page.locator(".workflow summary")).toHaveCount(1);
  await expect(page.getByText("Run all steps")).toHaveCount(0);
  await page.evaluate(() => (window as any).finishPlan());
  await page.getByText("Yes, use this").click();
  await expect(page.locator(".workflow summary")).toHaveCount(2);
  await expect(page.getByText("Run all steps")).toBeEnabled();
});
import qr from "qrcode";
import { Document, Paragraph, Packer } from "docx";
import { workbook } from "../src/workbook";
import { readSheet } from "read-excel-file/node";
const newIds =
  "flip combine upscale obscure editor strip pdfCompress pdfEdit organise protect unlock pdfRotate pdfMark vConvert vCompress vCrop vResize vMerge vRotate vAudio vFrames vSpeed vMute aConvert aCompress aTrim aMerge aVolume aSpeed gCompress gResize gCrop gVideo gFrames wordPDF pdfWord excelPDF pdfExcel slidesPDF archive qrRead".split(
    " ",
  );
for (const id of newIds)
  test("directory / " + id, async ({ page }) => {
    const sample = await fixture(page);
    let files = [sample];
    const set = (name, buffer, mimeType = "application/octet-stream") =>
      (files = [{ name, buffer: Buffer.from(buffer), mimeType }]);
    if (/^(pdf|organise|protect|unlock)/.test(id)) {
      const d = await PDFDocument.create();
      d.addPage([300, 300]).drawText("Hello world", { x: 20, y: 80 });
      let b = await d.save();
      if (id === "unlock") {
        const { PDF } = await import("@libpdf/core"),
          e = await PDF.load(b);
        e.setProtection({
          userPassword: "test-reader",
          ownerPassword: "test-owner",
        });
        b = await e.save();
      }
      set("sample.pdf", b, "application/pdf");
    }
    if (/^[vag][A-Z]/.test(id)) {
      test.skip(!process.env.FFMPEG, "Needs local fixture generator");
      const vid = ["-f", "lavfi", "-i", "color=blue:s=360x240:r=5:d=6"];
      const aud = ["-f", "lavfi", "-i", "sine=frequency=220:duration=6"];
      const args =
        id[0] === "a"
          ? [...aud, "-f", "mp3"]
          : id[0] === "g"
            ? [...vid, "-f", "gif"]
            : [
                ...vid,
                ...aud,
                "-shortest",
                "-movflags",
                "frag_keyframe+empty_moov",
                "-f",
                "mp4",
              ];
      set(
        "sample." + (id[0] === "a" ? "mp3" : id[0] === "g" ? "gif" : "mp4"),
        execFileSync(process.env.FFMPEG!, [
          "-loglevel",
          "error",
          ...args,
          "pipe:1",
        ]),
      );
    }
    if (id === "wordPDF")
      set(
        "source.docx",
        await Packer.toBuffer(
          new Document({
            sections: [{ children: [new Paragraph("Hello docx")] }],
          }),
        ),
      );
    if (id === "excelPDF") {
      set("source.xlsx", workbook([["Hello workbook", "12"]]));
    }
    if (id === "slidesPDF")
      set(
        "source.pptx",
        zipSync({
          "ppt/slides/slide1.xml": new TextEncoder().encode(
            "<slide><p><t>Hello slide</t></p></slide>",
          ),
        }),
      );
    if (id === "archive")
      set("source.zip", zipSync({ "a.txt": new Uint8Array([65]) }));
    if (id === "qrRead")
      set("code.png", await qr.toBuffer("test code"), "image/png");
    if (["vMerge", "aMerge", "combine"].includes(id))
      files.push({ ...files[0], name: "second-" + files[0].name });
    await page.locator("input[type=file]").setInputFiles(files);
    await openDirectory(page);
    await page.locator("[data-tool=" + id + "]").click();
    if (id === "protect")
      await page.getByLabel("Open password").fill("test-reader");
    if (id === "protect" || id === "unlock")
      await page.getByLabel("Owner password").fill("test-owner");
    if (id === "archive") {
      await page.getByLabel("Output format").click();
      await page.getByRole("option", { name: "tar", exact: true }).click();
    }
    const b = await result(page);
    if (id === "qrRead") expect(b.toString()).toBe("test code");
    if (
      [
        "wordPDF",
        "excelPDF",
        "slidesPDF",
        "organise",
        "unlock",
        "pdfRotate",
      ].includes(id)
    )
      expect((await PDFDocument.load(b)).getPageCount()).toBe(1);
    if (id === "pdfWord")
      expect(unzipSync(b)["word/document.xml"]).toBeDefined();
    if (id === "pdfExcel") {
      expect((await readSheet(b))[0][0]).toContain("Hello");
    }
    if (id === "archive") expect(b.subarray(257, 262).toString()).toBe("ustar");
  });
test("complete directory, clipboard and original preview", async ({ page }) => {
  await expect(page.locator(".brand")).toHaveText("omniverto");

  await expect(page.locator(".tile")).toHaveCount(catalog.length);
  const png = await fixture(page);
  await page.evaluate((b64) => {
    const data = Uint8Array.from(atob(b64), (v) => v.charCodeAt(0)),
      dt = new DataTransfer();
    dt.items.add(new File([data], "pasted.png", { type: "image/png" }));
    window.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }),
    );
  }, png.buffer.toString("base64"));
  await page.getByTitle("Preview pasted.png").click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await openDirectory(page);
  await expect(page.getByText(/\d+ compatible tools/)).toBeVisible();
  await expect(page.locator("[data-tool=aTrim]")).toHaveCount(0);
  await page.getByRole("button", { name: "Remove pasted.png" }).click();
  await expect(page.locator(".outlined-category")).toHaveCount(
    Object.keys(groups).length,
  );
  await page.locator("[data-tool=qrRead]").scrollIntoViewIfNeeded();
  await expect(page.locator("[data-tool=qrRead]")).toBeInViewport();
});
test("unlock rejects incorrect credentials", async ({ page }) => {
  const { PDF } = await import("@libpdf/core"),
    doc = PDF.create();
  doc.addPage();
  doc.setProtection({ userPassword: "reader", ownerPassword: "owner" });
  await page.locator("[type=file]").setInputFiles({
    name: "private.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  });
  await openDirectory(page);
  await page.locator("[data-tool=unlock]").click();
  await page.getByLabel("Owner password").fill("incorrect");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("a[download]")).toHaveCount(0);
});
