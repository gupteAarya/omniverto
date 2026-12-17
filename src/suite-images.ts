import { canvas, encode, read, num, check, image, scale } from "./image";
import { output, colour, stem } from "./export-helpers";
import type { Params } from "./tools";
type Context = CanvasRenderingContext2D;
const png = async (c: Context, name: string) =>
  output(await encode(c), name + ".png");
const pct = (n: string) => num(n, 0, 100) / 100;
function fit(src: HTMLCanvasElement, w: number, h: number, p: Params) {
  const c = canvas(w, h);
  const r = (p.fit === "Contain" ? Math.min : Math.max)(
    w / src.width,
    h / src.height,
  );
  const a = src.width * r,
    b = src.height * r;
  c.imageSmoothingQuality = "high";
  if (p.fit === "Contain") {
    c.fillStyle = "white";
    c.fillRect(0, 0, w, h);
  }
  c.drawImage(
    src,
    (w - a) * pct(p.leftPct ?? "50"),
    (h - b) * pct(p.topPct ?? "50"),
    a,
    b,
  );
  return c;
}
// Inverse projective map from a unit square to the selected quadrilateral.
function rectify(src: Context, p: Params) {
  const { width: w, height: h } = src.canvas;
  const v = p.corners
    .split(",")
    .map((s, i) => pct(s) * (i % 2 ? h - 1 : w - 1));
  check(v.length === 8, "Choose four corners.");
  const [a, b, c, d, e, f, g, h2] = v;
  const xs = [a, c, e, g],
    ys = [b, d, f, h2];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      k = (i + 2) % 4;
    check(
      (xs[j] - xs[i]) * (ys[k] - ys[i]) > (xs[k] - xs[i]) * (ys[j] - ys[i]),
      "Keep the corners clockwise without crossing.",
    );
  }
  const W =
    Math.round(Math.max(Math.hypot(c - a, d - b), Math.hypot(e - g, f - h2))) +
    1;
  const H =
    Math.round(Math.max(Math.hypot(g - a, h2 - b), Math.hypot(e - c, f - d))) +
    1;
  const det = (c - e) * (h2 - f) - (g - e) * (d - f);
  const x = a - c + e - g,
    y = b - d + f - h2;
  const u = (x * (h2 - f) - y * (g - e)) / det,
    t = (y * (c - e) - x * (d - f)) / det;
  const out = canvas(W, H),
    pixels = src.getImageData(0, 0, w, h).data,
    result = out.createImageData(W, H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const s = i / (W - 1),
        r = j / (H - 1),
        z = 1 + u * s + t * r;
      const px = Math.round(
        (a + (c - a + u * c) * s + (g - a + t * g) * r) / z,
      );
      const py = Math.round(
        (b + (d - b + u * d) * s + (h2 - b + t * h2) * r) / z,
      );
      const from = (py * w + px) * 4,
        to = (j * W + i) * 4;
      for (let k = 0; k < 4; k++) result.data[to + k] = pixels[from + k];
    }
  out.putImageData(result, 0, 0);
  return out;
}
async function grid(files: File[], p: Params, stitch: boolean) {
  const dims = [];
  for (const f of files) {
    const b = await createImageBitmap(f);
    dims.push([b.width, b.height]);
    b.close();
  }
  const overlap = stitch
    ? num(p.overlap, 0, Math.min(...dims.map((d) => d[1])) - 1)
    : 0;
  const cols = stitch ? 1 : num(p.cols, 1, 30),
    w = stitch ? Math.max(...dims.map((d) => d[0])) : num(p.size, 80, 2000);
  const h = Math.round(w * 0.75);
  const c = canvas(
    w * cols,
    stitch
      ? dims.reduce((a, d) => a + d[1] - overlap, overlap)
      : Math.ceil(files.length / cols) * (h + 30),
  );
  c.fillStyle = "#fff";
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.fillStyle = "#24242d";
  c.font = "14px sans-serif";
  let y = 0;
  for (const [i, file] of files.entries()) {
    const src = (await read(file)).canvas,
      x = (i % cols) * w;
    if (stitch) {
      c.drawImage(src, 0, y);
      y += src.height - overlap;
    } else {
      y = Math.floor(i / cols) * (h + 30);
      c.drawImage(scale(src, w - 10, h, "Contain").canvas, x + 5, y);
      c.fillText(file.name, x + 6, y + h + 17, w - 12);
    }
  }
  return png(c, stitch ? "stitched" : "contact-sheet");
}
async function print(files: File[], p: Params) {
  const { PDFDocument } = await import("pdf-lib"),
    doc = await PDFDocument.create();
  const w = num(p.width, 1, 200),
    h = num(p.height, 1, 287),
    n = num(p.copies, 1, 200);
  const cols = Math.floor(202 / (w + 2)),
    rows = Math.floor(289 / (h + 2)),
    k = 72 / 25.4;
  check(
    Math.ceil((files.length * n) / (cols * rows)) <= 60,
    "Reduce the copies to fit 60 sheets.",
  );
  let at = 0;
  for (const file of files) {
    const src = (await read(file)).canvas;
    const img = await doc.embedJpg(
      await (
        await encode(
          scale(
            src,
            Math.round((w * 300) / 25.4),
            Math.round((h * 300) / 25.4),
            "Cover",
          ),
          "jpg",
        )
      ).arrayBuffer(),
    );
    for (let i = 0; i < n; i++, at++) {
      const cell = at % (rows * cols);
      if (!cell) doc.addPage([210 * k, 297 * k]);
      doc
        .getPages()
        .at(-1)!
        .drawImage(img, {
          x: k * (5 + (cell % cols) * (w + 2)),
          y: k * (292 - h - Math.floor(cell / cols) * (h + 2)),
          width: w * k,
          height: h * k,
        });
    }
  }
  return output(await doc.save(), "print.pdf", "application/pdf");
}
function captions(c: Context, id: string, p: Params) {
  const { width: w, height: h } = c.canvas,
    size =
      id === "meme" ? Math.max(8, Math.round(h * 0.1)) : num(p.size, 10, 300);
  c.font = "900 " + size + "px sans-serif";
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.lineJoin = "round";
  c.strokeStyle = "#111";
  c.lineWidth = size * 0.1;
  c.fillStyle = colour(p.colour);
  function put(label: string, x: number, y: number) {
    const length = Math.min(w * 0.95, c.measureText(label).width);
    const pos = [
      length / 2 + x * (w - length),
      size * 0.65 + y * (h - size * 1.3),
    ] as const;
    c.strokeText(label, ...pos, w * 0.95);
    c.fillText(label, ...pos, w * 0.95);
  }
  if (id === "meme") {
    put(p.top, 0.5, 0.02);
    put(p.bottom, 0.5, 0.98);
  } else put(p.text, pct(p.leftPct), pct(p.topPct));
}
function subtitles(s: string, p: Params) {
  check(s.trim(), "Add at least one subtitle.");
  const shift = Number(p.shift);
  check(Number.isSafeInteger(shift), "Enter whole milliseconds.");
  const time = (v: string) =>
    v
      .split(/[:,.]/)
      .reduce((sum, n, i) => sum * (i === 3 ? 1000 : 60) + Number(n), 0);
  const stamp = (v: number) =>
    [
      Math.floor(v / 3600000),
      Math.floor(v / 60000) % 60,
      Math.floor(v / 1000) % 60,
    ]
      .map((x) => String(x).padStart(2, "0"))
      .join(":") +
    "," +
    String(v % 1000).padStart(3, "0");
  return (
    s
      .trim()
      .replace(/\r/g, "")
      .split(/\n\s*\n/)
      .map((block, i) => {
        const match = block.match(
          /^(?:\d+\n)?(\d{2,}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{2,}:\d{2}:\d{2}[.,]\d{3})[^\n]*\n([\s\S]+)$/,
        );
        check(match, "Check subtitle " + (i + 1) + ". Use SRT timestamps.");
        const a = time(match[1]) + shift,
          b = time(match[2]) + shift;
        check(
          a >= 0 && b > a,
          "Choose a non-negative start before the end of cue " + (i + 1) + ".",
        );
        return i + 1 + "\n" + stamp(a) + " --> " + stamp(b) + "\n" + match[3];
      })
      .join("\n\n") + "\n"
  );
}
export async function pictures(files: File[], id: string, p: Params) {
  if (id === "stitch" || id === "photoSheet")
    return [await grid(files, p, id === "stitch")];
  if (id === "printSheet") return [await print(files, p)];
  if (id === "gradient") {
    const w = num(p.width, 1),
      h = num(p.height, 1),
      c = canvas(w, h),
      angle = (num(p.angle, 0, 360) * Math.PI) / 180;
    const a = Math.cos(angle),
      b = Math.sin(angle),
      r = (Math.abs(a) * w + Math.abs(b) * h) / 2;
    const gradient = c.createLinearGradient(
      w / 2 - a * r,
      h / 2 - b * r,
      w / 2 + a * r,
      h / 2 + b * r,
    );
    gradient.addColorStop(0, colour(p.colour));
    gradient.addColorStop(1, colour(p.stroke));
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    return [await png(c, "gradient")];
  }
  if (id === "subEdit") check(files.length === 1, "Edit one SRT at a time.");
  const out: File[] = [];
  for (const file of files) {
    const name = stem(file) + "-" + id;
    if (id === "subEdit") {
      out.push(
        output(
          subtitles(p.cues || (await file.text()), p),
          name + ".srt",
          "application/x-subrip",
        ),
      );
      continue;
    }
    if (id === "stencil") {
      out.push(output(await image(file, "scan", p), name + ".png"));
      continue;
    }
    let c = await read(file);
    const src = c.canvas,
      w = src.width,
      h = src.height;
    if (id === "perspective") {
      c = rectify(c, p);
      if (p.mode === "Black and white") {
        out.push(
          output(
            await image(await png(c, name), "scan", { threshold: "150" }),
            name + ".png",
          ),
        );
        continue;
      }
    } else if (["examPhoto", "examSign", "passport"].includes(id)) {
      c = fit(src, num(p.width, 1), num(p.height, 1), p);
      out.push(
        output(
          await image(
            await png(c, name),
            "compress",
            { minKB: "0", maxKB: p.maxKB, format: "jpg" },
            true,
          ),
          name + ".jpg",
        ),
      );
      continue;
    } else if (id === "social") {
      const [a, b] = p.size.split("×").map(Number);
      c = fit(src, a, b, p);
    } else if (id === "avatar") {
      const a = num(p.size, 16, 4096);
      c = fit(src, a, a, p);
      if (p.shape === "Circle") {
        c.globalCompositeOperation = "destination-in";
        c.beginPath();
        c.arc(a / 2, a / 2, a / 2, 0, Math.PI * 2);
        c.fill();
      }
    } else if (id === "meme" || id === "youtube") {
      if (id === "youtube") c = fit(src, 1280, 720, {});
      captions(c, id, p);
    } else if (id === "carousel") {
      const n = num(p.count, 2, 20),
        height = num(p.height, 1, 1440);
      check(n + out.length <= 200, "Choose at most 200 slides.");
      const r = Math.max((n * 1080) / w, height / h);
      for (let i = 0; i < n; i++) {
        const slide = canvas(1080, height);
        slide.drawImage(
          src,
          (1080 * n - w * r) / 2 - i * 1080,
          (height - h * r) / 2,
          w * r,
          h * r,
        );
        out.push(await png(slide, name + "-" + (i + 1)));
      }
      continue;
    } else if (id === "ascii") {
      const cols = num(p.cols, 4, 360),
        rows = Math.max(1, Math.round((cols * h) / (2 * w)));
      check(cols * rows <= 500000, "Choose fewer columns.");
      const d = scale(src, cols, rows).getImageData(0, 0, cols, rows).data;
      let text = "";
      for (let i = 0; i < d.length; i += 4) {
        text += "@%#*+=-:. "[
          Math.round(((d[i] + d[i + 1] + d[i + 2]) * 3) / 255)
        ];
        if ((i / 4 + 1) % cols === 0) text += "\n";
      }
      out.push(output(text, name + ".txt", "text/plain"));
      continue;
    } else if (id === "pixelArt" || id === "signClear") {
      if (id === "pixelArt") {
        const b = num(p.amount, 1, 100);
        c = scale(src, Math.ceil(w / b), Math.ceil(h / b));
      }
      const frame = c.getImageData(0, 0, c.canvas.width, c.canvas.height),
        d = frame.data;
      const level = id === "pixelArt" ? 255 / (num(p.levels, 2, 32) - 1) : 0,
        threshold = id === "signClear" ? num(p.threshold, 0, 255) : 0;
      for (let i = 0; i < d.length; i += 4) {
        if (level)
          for (let k = 0; k < 3; k++)
            d[i + k] = Math.round(d[i + k] / level) * level;
        else if ((d[i] + d[i + 1] + d[i + 2]) / 3 >= threshold) d[i + 3] = 0;
      }
      c.putImageData(frame, 0, 0);
      if (level) {
        const full = canvas(w, h);
        full.imageSmoothingEnabled = false;
        full.drawImage(c.canvas, 0, 0, w, h);
        c = full;
      }
    } else throw Error("Unknown image tool.");
    out.push(await png(c, name));
  }
  return out;
}
