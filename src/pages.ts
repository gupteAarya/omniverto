import {
  PDFDocument,
  PDFName,
  PDFString,
  PDFHexString,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
  StandardFonts,
} from "pdf-lib";
import { openPdf, render } from "./pdf";
import { canvas, check, num, encode } from "./image";
import { output, stem } from "./export-helpers";
import type { Params } from "./tools";
import profile from "./srgb.icc?url";

async function archival(d: PDFDocument) {
  const ctx = d.context;
  const bytes = await (await fetch(profile)).arrayBuffer();
  const icc = ctx.register(ctx.flateStream(new Uint8Array(bytes), { N: 3 }));
  const intent = ctx.register(
    ctx.obj({
      Type: "OutputIntent",
      S: "GTS_PDFA1",
      OutputConditionIdentifier: PDFString.of("sRGB IEC61966-2.1"),
      DestOutputProfile: icc,
    }),
  );
  d.catalog.set(PDFName.of("OutputIntents"), ctx.obj([intent]));
  const xmp =
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" pdfaid:part="2" pdfaid:conformance="B"/></rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>';
  d.catalog.set(
    PDFName.of("Metadata"),
    ctx.register(
      ctx.stream(new TextEncoder().encode(xmp), {
        Type: "Metadata",
        Subtype: "XML",
      }),
    ),
  );
  const key = PDFHexString.of(crypto.randomUUID().replaceAll("-", ""));
  ctx.trailerInfo.ID = ctx.obj([key, key]);
}
export async function formFields(f: File) {
  const d = await PDFDocument.load(await f.arrayBuffer());
  return d
    .getForm()
    .getFields()
    .flatMap((field) => {
      const name = field.getName();
      if (field instanceof PDFTextField)
        return [
          { name, value: field.getText() ?? "", options: [] as string[] },
        ];
      if (field instanceof PDFCheckBox)
        return [
          {
            name,
            value: String(field.isChecked()),
            options: ["true", "false"],
          },
        ];
      if (
        field instanceof PDFRadioGroup ||
        field instanceof PDFDropdown ||
        field instanceof PDFOptionList
      ) {
        const v = field.getSelected();
        return [
          {
            name,
            value: (typeof v === "string" ? v : v?.[0]) ?? "",
            options: field.getOptions(),
          },
        ];
      }
      return [];
    });
}
async function edit(f: File, id: string, p: Params) {
  const d = await PDFDocument.load(await f.arrayBuffer());
  if (id === "numbers") {
    const font = await d.embedFont(StandardFonts.Helvetica),
      start = num(p.start, 0, 100000);
    d.getPages().forEach((page, i) => {
      const text = String(start + i),
        width = font.widthOfTextAtSize(text, 11),
        box = page.getCropBox();
      const x =
        box.x +
        Math.max(
          0,
          p.align === "Centre"
            ? (box.width - width) / 2
            : p.align === "Left"
              ? 16
              : box.width - width - 16,
        );
      page.drawText(text, { font, size: 11, x, y: box.y + 12 });
    });
  } else if (id === "pdfInfo") {
    d.setTitle(p.title);
    d.setAuthor(p.author);
    d.setSubject(p.subject);
    // Remove a stale metadata stream so readers use the new document information.
    d.catalog.delete(PDFName.of("Metadata"));
  } else if (id === "fill") {
    const form = d.getForm(),
      values = JSON.parse(p.values);
    check(
      values &&
        typeof values === "object" &&
        !Array.isArray(values) &&
        Object.keys(values).length,
      "Enter at least one form value.",
    );
    for (const [key, v] of Object.entries(values)) {
      const field = form.getField(key);
      check(!field.isReadOnly(), key + " is read only.");
      if (field instanceof PDFTextField) field.setText(String(v));
      else if (field instanceof PDFCheckBox) {
        check(["true", "false"].includes(String(v)), "Choose true or false.");
        String(v) === "true" ? field.check() : field.uncheck();
      } else if (
        field instanceof PDFDropdown ||
        field instanceof PDFRadioGroup ||
        field instanceof PDFOptionList
      )
        field.select(String(v));
      else throw Error("Unsupported field: " + key);
    }
  } else if (id === "blank") {
    const threshold = num(p.threshold, 1, 255),
      pages = await render(f, 1);
    for (let i = pages.length - 1; i >= 0; i--) {
      const c = pages[i].ctx!,
        pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
      if (!pixels.some((v, i) => i % 4 !== 3 && v < threshold)) d.removePage(i);
    }
    check(d.getPageCount(), "All pages appear blank. Raise the threshold.");
  }
  return d;
}
async function embedded(f: File) {
  const task = await openPdf(f),
    { OPS } = await import("pdfjs-dist"),
    out: File[] = [],
    seen = new Set<string>();
  let total = 0;
  try {
    const doc = await task.promise;
    check(doc.numPages <= 100, "Split files larger than 100 pages.");
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        ops = await page.getOperatorList();
      for (const [index, op] of ops.fnArray.entries()) {
        if (
          ![
            OPS.paintImageXObject,
            OPS.paintImageXObjectRepeat,
            OPS.paintInlineImageXObject,
          ].includes(op)
        )
          continue;
        const arg = ops.argsArray[index][0];
        let image = arg;
        if (typeof arg === "string") {
          const global = arg.startsWith("g_"),
            key = global ? arg : i + "-" + arg;
          if (seen.has(key)) continue;
          seen.add(key);
          const objects = global ? page.commonObjs : page.objs;
          image = await new Promise((resolve) => objects.get(arg, resolve));
        }
        if (!image) continue;
        const { width: w, height: h, data, bitmap } = image;
        total += w * h;
        check(
          total <= 40000000 && out.length < 200,
          "Split the PDF into smaller sections.",
        );
        const c = canvas(w, h);
        if (bitmap) c.drawImage(bitmap, 0, 0);
        else if (data) {
          const img = c.createImageData(w, h);
          for (let k = 0; k < w * h; k++) {
            const offset =
              Math.floor(k / w) * Math.ceil(w / 8) + Math.floor((k % w) / 8);
            for (let j = 0; j < 3; j++)
              img.data[k * 4 + j] =
                data.length === 3 * w * h
                  ? data[k * 3 + j]
                  : data.length === 4 * w * h
                    ? data[k * 4 + j]
                    : ((data[offset] >> (7 - ((k % w) % 8))) & 1) * 255;
            img.data[k * 4 + 3] =
              data.length === 4 * w * h ? data[k * 4 + 3] : 255;
          }
          c.putImageData(img, 0, 0);
        } else continue;
        out.push(
          output(
            await encode(c),
            stem(f) + "-page-" + i + "-image-" + (out.length + 1) + ".png",
          ),
        );
      }
    }
    check(out.length, "No embedded raster images found.");
    return out;
  } finally {
    await task.destroy();
  }
}
async function presentation(f: File) {
  const Pptx = (await import("pptxgenjs")).default,
    deck = new Pptx();
  deck.layout = "LAYOUT_WIDE";
  const sheets = await render(f, 1.5);
  for (const { ctx, w, h } of sheets) {
    const r = Math.min(13.333 / w, 7.5 / h);
    deck.addSlide().addImage({
      data: ctx!.canvas.toDataURL("image/png"),
      w: w * r,
      h: h * r,
      x: (13.333 - w * r) / 2,
      y: (7.5 - h * r) / 2,
    });
  }
  const data = (await deck.write({ outputType: "arraybuffer" })) as ArrayBuffer;
  return output(
    new Uint8Array(data),
    stem(f) + ".pptx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  );
}
async function rebuild(files: File[], id: string, p: Params) {
  const d = await PDFDocument.create({ updateMetadata: false }),
    scale = id === "searchable" ? 2 : 1.5;
  const a = await render(files[0], scale),
    b = id === "pdfCompare" ? await render(files[1], scale) : [];
  const selected = p.page ? num(p.page, 1, a.length) - 1 : -1;
  let worker: import("tesseract.js").Worker | undefined;
  try {
    const font =
      id === "searchable" ? await d.embedFont(StandardFonts.Helvetica) : null;
    if (font) {
      const root = new URL(
        "./ocr/",
        globalThis.document?.baseURI ?? location.href,
      ).href;
      worker = await (
        await import("tesseract.js")
      ).createWorker("eng", 1, {
        workerPath: root + "worker.min.js",
        corePath: root,
        langPath: root,
        workerBlobURL: false,
      });
    }
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const source = a[i] ?? b[i];
      let c = source.ctx!,
        w = source.w,
        h = source.h;
      if (id === "pdfCompare") {
        const other = b[i]?.ctx;
        const area = canvas(
          Math.max(c.canvas.width, other?.canvas.width ?? 0),
          Math.max(c.canvas.height, other?.canvas.height ?? 0),
        );
        const side = canvas(area.canvas.width, area.canvas.height);
        if (a[i]) area.drawImage(c.canvas, 0, 0);
        if (other) side.drawImage(other.canvas, 0, 0);
        const width = area.canvas.width,
          height = area.canvas.height,
          first = area.getImageData(0, 0, width, height),
          second = side.getImageData(0, 0, width, height).data;
        const data = first.data;
        for (let k = 0; k < data.length; k += 4) {
          const changed =
            Math.abs(data[k] - second[k]) +
              Math.abs(data[k + 1] - second[k + 1]) +
              Math.abs(data[k + 2] - second[k + 2]) +
              Math.abs(data[k + 3] - second[k + 3]) >
            40;
          const gray = 160 + data[k] * 0.37;
          data[k] = changed ? 255 : gray;
          data[k + 1] = changed ? 60 : gray;
          data[k + 2] = changed ? 128 : gray;
          data[k + 3] = 255;
        }
        area.putImageData(first, 0, 0);
        c = area;
        w = width / scale;
        h = height / scale;
      }
      if (id === "gray") {
        const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height),
          data = img.data;
        for (let j = 0; j < data.length; j += 4)
          data[j] =
            data[j + 1] =
            data[j + 2] =
              0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2];
        c.putImageData(img, 0, 0);
      }
      if (i === selected) {
        const x = num(p.x),
          y = num(p.y),
          cw = num(p.width, 1),
          ch = num(p.height, 1);
        check(
          x + cw <= Math.ceil(w) && y + ch <= Math.ceil(h),
          "Select a rectangle inside the page.",
        );
        const left = Math.floor(x * scale),
          top = Math.floor(y * scale),
          width = Math.ceil((x + cw) * scale) - left,
          height = Math.ceil((y + ch) * scale) - top;
        if (id === "redact") {
          c.fillStyle = "#000";
          c.fillRect(left, top, width, height);
        } else {
          const crop = canvas(width, height);
          crop.drawImage(c.canvas, -left, -top);
          c = crop;
          w = cw;
          h = ch;
        }
      }
      const pw = id === "pageSize" ? num(p.width, 1, 14400) : w,
        ph = id === "pageSize" ? num(p.height, 1, 14400) : h,
        r = Math.min(pw / w, ph / h);
      const page = d.addPage([pw, ph]);
      // Embed only the rendered pixels. Original objects can contain covered text or hidden content.
      const image = await d.embedPng(await (await encode(c)).arrayBuffer());
      page.drawImage(image, {
        x: (pw - w * r) / 2,
        y: (ph - h * r) / 2,
        width: w * r,
        height: h * r,
      });
      if (worker && font) {
        const result = await worker.recognize(c.canvas, {}, { blocks: true });
        for (const block of result.data.blocks ?? [])
          for (const para of block.paragraphs)
            for (const line of para.lines)
              for (const word of line.words) {
                const text = word.text.replace(/[^\x20-\x7e]/g, "").trim();
                if (!text) continue;
                const { x0, y0, x1, y1 } = word.bbox,
                  size = Math.min(
                    (y1 - y0) / scale,
                    (x1 - x0) / scale / font.widthOfTextAtSize(text, 1),
                  );
                if (size > 0)
                  page.drawText(text, {
                    font,
                    size,
                    x: x0 / scale,
                    y: h - y1 / scale,
                    opacity: 0,
                  });
              }
      }
    }
    if (id === "pdfA") await archival(d);
    return d;
  } finally {
    await worker?.terminate();
  }
}
export async function pages(files: File[], id: string, p: Params) {
  const out: File[] = [];
  if (id === "pdfCompare")
    check(files.length === 2, "Choose two PDFs to compare.");
  for (const f of files) {
    if (id === "embedded") out.push(...(await embedded(f)));
    else if (id === "slides") out.push(await presentation(f));
    else {
      const d = ["numbers", "blank", "fill", "pdfInfo"].includes(id)
        ? await edit(f, id, p)
        : await rebuild(id === "pdfCompare" ? files : [f], id, p);
      out.push(
        output(
          await d.save({ useObjectStreams: false }),
          stem(f) + "-" + id + ".pdf",
          "application/pdf",
        ),
      );
    }
    if (id === "pdfCompare") break;
  }
  return out;
}
