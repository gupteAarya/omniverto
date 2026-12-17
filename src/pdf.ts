import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { read, encode, num, check, point, canvas } from "./image";
import type { Params } from "./tools";
const save = async (d: PDFDocument) =>
  new Blob([new Uint8Array(await d.save())], { type: "application/pdf" });
export async function openPdf(f: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  return pdf.getDocument({
    data: await f.arrayBuffer(),
    isEvalSupported: false,
  } as any);
}
export async function pagePreview(file: File, index: number) {
  const task = await openPdf(file);
  try {
    const doc = await task.promise;
    const page = await doc.getPage(
      Math.min(doc.numPages, Math.max(1, index || 1)),
    );
    const original = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 900 / Math.max(original.width, original.height),
    });
    const ctx = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: ctx.canvas, viewport }).promise;
    return { blob: await encode(ctx), count: doc.numPages, viewport: original };
  } finally {
    await task.destroy();
  }
}
export async function thumbnail(f: File) {
  const task = await openPdf(f);
  try {
    const page = await (await task.promise).getPage(1);
    const original = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.min(1, 360 / Math.max(original.width, original.height)),
    });
    const ctx = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: ctx.canvas, viewport }).promise;
    return encode(ctx);
  } finally {
    await task.destroy();
  }
}
export async function render(f: File, scale: number, text = false) {
  const task = await openPdf(f);
  try {
    const doc = await task.promise;
    check(doc.numPages <= 60, "Limit rendering to 60 pages.");
    const out: {
      ctx?: CanvasRenderingContext2D;
      words?: string;
      w: number;
      h: number;
    }[] = [];
    let pixels = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        view = page.getViewport({ scale }),
        w = view.width / scale,
        h = view.height / scale;
      if (text) {
        let words = "",
          lastY = NaN,
          endX = 0;
        for (const item of (await page.getTextContent()).items) {
          if (!("str" in item)) continue;
          const x = item.transform[4],
            y = item.transform[5];
          if (Number.isFinite(lastY) && !words.endsWith("\n"))
            words += Math.abs(lastY - y) > 3 ? "\n" : x - endX > 7 ? "\t" : " ";
          words += item.str + (item.hasEOL ? "\n" : "");
          lastY = y;
          endX = x + item.width;
        }
        words = words.trim();
        if (words) {
          out.push({ words, w, h });
          continue;
        }
      }
      pixels += view.width * view.height;
      check(
        pixels < 40000000,
        "Too many pixels. Split the PDF or use a lower scale.",
      );
      const ctx = canvas(Math.ceil(view.width), Math.ceil(view.height));
      await page.render({ canvas: ctx.canvas, viewport: view }).promise;
      out.push({ ctx, w, h });
    }
    return out;
  } finally {
    await task.destroy();
  }
}
export async function combine(files: File[], images: boolean) {
  const d = await PDFDocument.create();
  for (const f of files) {
    if (images) {
      const c = await read(f),
        img = await d.embedPng(await (await encode(c)).arrayBuffer());
      d.addPage([img.width, img.height]).drawImage(img);
    } else {
      const src = await PDFDocument.load(await f.arrayBuffer());
      for (const page of await d.copyPages(src, src.getPageIndices()))
        d.addPage(page);
    }
  }
  return save(d);
}
export async function pdfTool(f: File, id: string, p: Params) {
  if (id === "render")
    return Promise.all(
      (await render(f, num(p.scale, 1, 4))).map((a) =>
        encode(a.ctx!, p.format),
      ),
    );
  if (id === "compress") {
    const max = num(p.maxKB, 1, 100000) * 1000,
      min = num(p.minKB, 0, 100000) * 1000;
    const original = await PDFDocument.load(await f.arrayBuffer());
    check(original.getPageCount() > 0, "Empty PDF");
    if (f.size <= max && f.size >= min) return [f];
    for (const factor of [1.5, 1, 0.65, 0.4]) {
      const pages = await render(f, factor);
      for (const q of [0.84, 0.56, 0.3]) {
        const d = await PDFDocument.create();
        for (const { ctx, w, h } of pages) {
          const img = await d.embedJpg(
            await (await encode(ctx!, "jpg", q)).arrayBuffer(),
          );
          d.addPage([w, h]).drawImage(img, { width: w, height: h });
        }
        const result = await save(d);
        if (result.size <= max && result.size >= min) return [result];
      }
    }
    throw Error("Could not meet the requested PDF size range.");
  }
  const d = await PDFDocument.load(await f.arrayBuffer()),
    n = d.getPageCount();
  if (id === "split") {
    check(n <= 200, "Split up to 200 pages at a time.");
    const pages = new Set<number>();
    for (const range of (p.pages === "all" ? "1-" + n : p.pages).split(",")) {
      check(/^\s*\d+(-\d+)?\s*$/.test(range), "Use pages like 1,3-5.");
      const [a, b = a] = range.split("-").map(Number);
      check(a >= 1 && a <= b && b <= n, "Invalid page selection.");
      for (let i = a; i <= b; i++) pages.add(i - 1);
    }
    const out = [];
    for (const i of pages) {
      const one = await PDFDocument.create();
      one.addPage((await one.copyPages(d, [i]))[0]);
      out.push(await save(one));
    }
    return out;
  }
  check(
    ["sign", "rotate", "watermark"].includes(id),
    "Choose a PDF tool for this file.",
  );
  const font = await d.embedFont(
    id === "sign"
      ? StandardFonts.TimesRomanItalic
      : StandardFonts.HelveticaBold,
  );
  for (const page of id === "sign"
    ? [d.getPage(num(p.page, 1, n) - 1)]
    : d.getPages()) {
    if (id === "rotate") {
      page.setRotation(
        degrees((page.getRotation().angle + Number(p.degrees)) % 360),
      );
      continue;
    }
    const { width: w, height: h } = page.getSize(),
      size = Math.min(
        w * 0.06,
        h * 0.09,
        (w * 0.88) / font.widthOfTextAtSize(p.text, 1),
      );
    const [x, y] = point(w, h, font.widthOfTextAtSize(p.text, size), size, p);
    page.drawText(p.text, {
      x,
      y: h - y - size,
      size,
      font,
      opacity: id === "sign" ? 1 : num(p.opacity, 1, 100) / 100,
    });
  }
  return [await save(d)];
}
