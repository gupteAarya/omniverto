import { inputOrder, spec, step, type Step } from "./tools";
import { image, read, check, num, canvas, encode } from "./image";
const base = (s: string) => s.replace(/\.[^.]+$/, "");
const ext = (s: string) => s.slice(base(s).length);
const bytes = async (f: Blob) => new Uint8Array(await f.arrayBuffer());
export async function detect(f: File) {
  const b = await bytes(f.slice(0, 16)),
    s = String.fromCharCode(...b);
  return s.startsWith("%PDF-")
    ? "pdf"
    : s.startsWith("PK")
      ? "zip"
      : s.startsWith("\x89PNG")
        ? "png"
        : s.startsWith("\xff\xd8")
          ? "jpg"
          : s.startsWith("GIF")
            ? "gif"
            : s.includes("WEBP")
              ? "webp"
              : s.startsWith("BM")
                ? "bmp"
                : "unknown";
}
function file(b: Blob, name: string) {
  check(b.size, "Empty output.");
  return new File([b], name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_"), {
    type: b.type,
  });
}
function unique(files: File[]) {
  const names = new Set<string>();
  return files.map((f) => {
    let name = f.name,
      i = 1;
    while (names.has(name.toLowerCase()))
      name = base(f.name) + "-" + ++i + ext(f.name);
    names.add(name.toLowerCase());
    return name === f.name ? f : new File([f], name, { type: f.type });
  });
}
export async function archive(files: File[], name: string) {
  const { zip } = await import("fflate"),
    items: Record<string, Uint8Array> = Object.create(null);
  for (const f of unique(files)) items["files/" + f.name] = await bytes(f);
  const b = await new Promise<Uint8Array>((resolve, reject) =>
    zip(items, { level: 1 }, (err, b) => (err ? reject(err) : resolve(b))),
  );
  return file(
    new Blob([new Uint8Array(b)], { type: "application/zip" }),
    name.replace(/\.zip$/i, "") + ".zip",
  );
}
export async function unzip(f: File) {
  const { Unzip, UnzipInflate } = await import("fflate");
  let sum = 0,
    count = 0,
    pending = 0;
  const files: File[] = [];
  const stream = new Unzip((item) => {
    check(++count <= 200, "ZIP exceeds 200 entries.");
    check(!item.name.split(/[\\/]/).includes(".."), "Unsafe ZIP path.");
    check((item.originalSize || 0) <= 60000000, "ZIP exceeds 60 MB.");
    const chunks: BlobPart[] = [];
    pending++;
    item.ondata = (error, data, final) => {
      if (error) throw error;
      sum += data.length;
      check(sum <= 60000000, "ZIP exceeds 60 MB.");
      if (data.length) chunks.push(new Uint8Array(data));
      if (final) {
        pending--;
        if (chunks.length && !item.name.endsWith("/"))
          files.push(file(new Blob(chunks), item.name.split(/[\\/]/).pop()!));
      }
    };
    item.start();
  });
  stream.register(UnzipInflate);
  const input = await bytes(f);
  for (let i = 0; i < input.length; i += 8192)
    stream.push(input.subarray(i, i + 8192), i + 8192 >= input.length);
  check(!pending, "Incomplete ZIP.");
  return files;
}
// Isolate ink from a light sheet, including blue pen on faint ruled paper.
function inkMask(ctx: CanvasRenderingContext2D, threshold: number) {
  const { width, height } = ctx.canvas;
  const frame = ctx.getImageData(0, 0, width, height),
    pixels = frame.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const brightness =
      255 -
      ((255 - Math.min(pixels[i], pixels[i + 1], pixels[i + 2])) *
        pixels[i + 3]) /
        255;
    pixels[i] =
      pixels[i + 1] =
      pixels[i + 2] =
        brightness < threshold ? 0 : 255;
    pixels[i + 3] = 255;
  }
  ctx.putImageData(frame, 0, 0);
}
export async function extract(
  f: File,
  pdf: boolean,
  handwriting?: { layout: string; threshold: number },
) {
  const pages = pdf
    ? await (await import("./pdf")).render(f, 2, !handwriting)
    : [{ ctx: await read(f), words: "" }];
  let worker: import("tesseract.js").Worker | undefined;
  const texts = [];
  try {
    for (const a of pages) {
      if (a.words) {
        texts.push(a.words);
        continue;
      }
      const root = new URL(
        "./ocr/",
        globalThis.document?.baseURI ?? location.href,
      ).href;
      if (!worker) {
        const { createWorker, PSM } = await import("tesseract.js");
        worker = await createWorker("eng", 1, {
          workerPath: root + "worker.min.js",
          corePath: root,
          langPath: root,
          workerBlobURL: false,
        });
        if (handwriting)
          await worker.setParameters({
            tessedit_pageseg_mode:
              handwriting.layout === "Single line"
                ? PSM.SINGLE_LINE
                : handwriting.layout === "Scattered notes"
                  ? PSM.SPARSE_TEXT
                  : PSM.SINGLE_BLOCK,
          });
      }
      if (handwriting?.threshold) inkMask(a.ctx!, handwriting.threshold);
      texts.push((await worker.recognize(a.ctx!.canvas)).data.text);
    }
    const text = texts.join("\n\n").trim();
    check(text, "No readable text found.");
    return new Blob([text], { type: "text/plain" });
  } finally {
    await worker?.terminate();
  }
}
import { specialty, optional, generates } from "./suite-catalog";
import { extraById } from "./expansion";
async function execute(
  files: File[],
  { id, p }: Step,
  locked: boolean,
  report: (index: number, file: File) => void,
): Promise<File[]> {
  for (const [key, label] of spec(id).fields)
    check(optional(id, key) || p[key].trim(), label + " is required.");
  if (id === "qr") {
    const url = await (
      await import("qrcode")
    ).toDataURL(p.text, { width: num(p.width, 128, 2048), margin: 4 });
    return [file(await (await fetch(url)).blob(), "qr.png")];
  }
  const tool = specialty.get(id);
  check(
    files.length || generates(id) || tool?.fields.some(([k]) => k === "data"),
    "Add files first.",
  );
  if (p.inputOrder) {
    const order = inputOrder(p.inputOrder, files.length);
    if (!order) throw Error("Choose the file order again for this batch.");
    files = order.map((i) => files[i]);
  }
  if (tool)
    return (await import("./suite-engine")).processSuite(
      files,
      tool,
      p,
      report,
    );
  const group = extraById.get(id)?.group;
  if (group === "Images")
    return (await import("./picture")).picture(files, id, p);
  if (group === "PDFs") return (await import("./pages")).pages(files, id, p);
  if (group === "GIFs")
    return (await import("./animation")).animation(files, id, p);
  if (group === "Documents" || group === "Files and utilities")
    return (await import("./utilities")).utilities(files, id, p);
  if (id === "combine") {
    check(files.length >= 2, "Select at least two images.");
    const horizontal = p.layout === "Horizontal",
      images: HTMLCanvasElement[] = [];
    let w = 0,
      h = 0;
    for (const f of files) {
      const img = (await read(f)).canvas;
      w = horizontal ? w + img.width : Math.max(w, img.width);
      h = horizontal ? Math.max(h, img.height) : h + img.height;
      check(w * h <= 24000000, "Combined image exceeds 24 MP.");
      images.push(img);
    }
    const c = canvas(w, h);
    let at = 0;
    for (const img of images) {
      c.drawImage(img, horizontal ? at : 0, horizontal ? 0 : at);
      at += horizontal ? img.width : img.height;
    }
    return [file(await encode(c), "combined.png")];
  }
  if (/^(v|a|g)[A-Z]/.test(id) || id === "trim")
    return (await import("./transcode")).transcode(files, id, p, report);
  if (
    [
      "wordPDF",
      "slidesPDF",
      "excelPDF",
      "pdfWord",
      "pdfExcel",
      "pdfEdit",
      "organise",
      "protect",
      "unlock",
      "archive",
      "qrRead",
    ].includes(id)
  )
    return (await import("./documents")).extra(files, id, p);
  if (["pdfCompress", "pdfRotate", "pdfMark"].includes(id)) {
    for (const f of files)
      check((await detect(f)) === "pdf", "Select PDF files.");
    const alias: Record<string, string> = {
      pdfCompress: "compress",
      pdfRotate: "rotate",
      pdfMark: "watermark",
    };
    return execute(
      files,
      step(alias[id], { position: "Center", ...p }),
      locked,
      report,
    );
  }
  if (id === "zip") return [await archive(files, p.name)];
  if (id === "merge" || id === "pdf") {
    if (id === "merge")
      check(files.length >= 2, "Add at least two PDFs to merge.");
    return [
      file(
        await (await import("./pdf")).combine(files, id === "pdf"),
        id === "merge" ? "merged.pdf" : "images.pdf",
      ),
    ];
  }
  if (id === "gif")
    return [
      file(
        await (await import("./media")).media(files, id === "gif", p),
        id === "gif" ? "animation.gif" : "clip.mp4",
      ),
    ];
  const out: File[] = [];
  for (const [i, f] of files.entries()) {
    report(i, f);
    if (
      id === "compress" &&
      p.skip === "Keep originals" &&
      f.size <= Number(p.maxKB) * 1000 &&
      f.size >= Number(p.minKB) * 1000
    ) {
      out.push(f);
      continue;
    }
    const name = base(f.name),
      kind = await detect(f),
      isPDF = kind === "pdf";
    if (id === "rename") {
      out.push(
        file(
          f,
          p.pattern
            .replaceAll("{index}", String(i + 1))
            .replaceAll("{name}", name) + ext(f.name),
        ),
      );
      continue;
    }
    if (id === "unzip") {
      check(kind === "zip", "Choose a ZIP file.");
      out.push(...(await unzip(f)));
      continue;
    }
    if (id === "inspect") {
      const info: Record<string, unknown> = {
        name: f.name,
        bytes: f.size,
        detected: kind,
        reported: f.type,
      };
      if (["jpg", "webp", "png", "gif", "bmp"].includes(kind)) {
        const { width, height } = (await read(f)).canvas;
        Object.assign(info, { width, height });
      }
      out.push(
        file(
          new Blob([JSON.stringify(info, null, 2)], {
            type: "application/json",
          }),
          name + ".json",
        ),
      );
      continue;
    }
    if (id === "text") {
      out.push(file(await extract(f, isPDF), name + ".txt"));
      continue;
    }
    if (id === "split") {
      check(isPDF, "Select a PDF.");
      for (const { page, blob } of await (
        await import("./pdf")
      ).splitPdf(f, p.pages))
        out.push(file(blob, name + "-" + page + ".pdf"));
      continue;
    }
    if (isPDF) {
      const blobs = await (await import("./pdf")).pdfTool(f, id, p);
      for (const [j, b] of blobs.entries())
        out.push(
          file(
            b,
            name +
              (id === "render" ? "-" + (j + 1) : "") +
              "." +
              (id === "render" ? p.format : "pdf"),
          ),
        );
    } else {
      check(!["split", "render", "sign"].includes(id), "Select a PDF.");
      const b = await image(f, id, p, locked);
      out.push(file(b, name + "." + (p.format || "png")));
    }
  }
  return out;
}
export async function run(
  files: File[],
  steps: Step[],
  progress: (s: string) => void,
  beforeStep?: (files: File[], index: number, step: Step) => Promise<Step>,
) {
  check(steps.length && steps.length <= 12, "Choose 1–12 steps.");
  let locked = false;
  for (const [i, s] of steps.entries()) {
    if (["folderTree", "fileSizes"].includes(s.id))
      check(files.length <= 5000, "Choose a folder with up to 5,000 files.");
    else
      check(
        files.length <= 200 &&
          files.reduce((a, f) => a + f.size, 0) <= 100000000,
        "Limit batches to 100 MB and 200 files.",
      );
    const label = i + 1 + " / " + steps.length + " · " + spec(s.id).label;
    progress(label);
    await new Promise((r) => setTimeout(r, 10));
    const operation = beforeStep ? await beforeStep(files, i, s) : s;
    let name = "";
    try {
      files = unique(
        await execute(
          files,
          step(operation.id, operation.p),
          locked,
          (index, file) => {
            name = file.name;
            if (files.length > 1)
              progress(
                label + " · File " + (index + 1) + " of " + files.length,
              );
          },
        ),
      );
    } catch (error) {
      throw Error(
        label +
          (name ? " · " + name : "") +
          " — " +
          (error instanceof Error
            ? error.message
            : "Check the settings and retry."),
      );
    }
    check(files.length, "No files produced.");
    if (s.id === "resize" || s.id === "crop") locked = true;
    for (const f of files) {
      if (["rename", "unzip", "zipExplorer"].includes(s.id)) continue;
      if (/\.(jpg|png|webp|gif|pdf|zip)$/i.test(f.name))
        check(
          (await detect(f)) === ext(f.name).slice(1).toLowerCase(),
          "Output format validation failed.",
        );
    }
  }
  return files;
}
