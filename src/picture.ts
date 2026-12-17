import {
  canvas,
  check,
  num,
  read,
  encode,
  clearBackground,
  scale,
} from "./image";
import {
  stem,
  json,
  output,
  colour,
  hex,
  integer,
  join,
  pngChunk,
  imageInfo,
} from "./export-helpers";
import type { Params } from "./tools";
type C = CanvasRenderingContext2D;
const png = async (c: C, name: string) =>
  output(await encode(c), name + ".png");
function paint(c: C, col: string) {
  c.fillStyle = colour(col);
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
}
function histogram(data: Uint8ClampedArray) {
  const c = canvas(768, 360),
    bins = Array.from({ length: 3 }, () => new Uint32Array(256));
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]) for (let k = 0; k < 3; k++) bins[k][data[i + k]]++;
  paint(c, "#111827");
  c.globalCompositeOperation = "screen";
  const peak = Math.log1p(Math.max(1, ...bins.flatMap((b) => [...b])));
  bins.forEach((b, j) => {
    c.fillStyle = ["#f33342", "#12c966", "#247aff"][j];
    b.forEach((n, i) =>
      c.fillRect(i * 3, 360, 3, (-350 * Math.log1p(n)) / peak),
    );
  });
  return c;
}
function palette(data: Uint8ClampedArray, count: number) {
  const bins = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]],
        key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
      const v = bins.get(key) ?? [0, 0, 0, 0];
      v[0] += r;
      v[1] += g;
      v[2] += b;
      v[3]++;
      bins.set(key, v);
    }
  const list = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, count);
  check(list.length, "No visible pixels.");
  const c = canvas(list.length * 140, 220);
  paint(c, "#ffffff");
  c.font = "bold 20px monospace";
  list.forEach((v, i) => {
    const value = hex(v.slice(0, 3).map((x) => Math.round(x / v[3])));
    c.fillStyle = value;
    c.fillRect(i * 140, 0, 140, 170);
    c.fillStyle = "#171717";
    c.fillText(value, i * 140 + 26, 201);
  });
  return c;
}
export async function picture(files: File[], id: string, p: Params) {
  const result: File[] = [];
  if (id === "collage") {
    check(files.length >= 2, "Add at least two images.");
    const cols = num(p.cols, 1, 20),
      rows = Math.ceil(files.length / cols),
      size = num(p.size, 1, 4096),
      gap = num(p.gap, 0, 500),
      c = canvas(cols * (size + gap) + gap, rows * (size + gap) + gap);
    paint(c, p.colour);
    for (const [i, f] of files.entries())
      c.drawImage(
        scale((await read(f)).canvas, size, size, "Cover").canvas,
        gap + (i % cols) * (size + gap),
        gap + Math.floor(i / cols) * (size + gap),
      );
    return [await png(c, "collage")];
  }
  if (id === "compareImages") {
    check(files.length === 2, "Select exactly two images.");
    const a = (await read(files[0])).canvas,
      b = (await read(files[1])).canvas,
      w = a.width,
      h = a.height;
    const side = p.mode === "Side by side",
      c = canvas(side ? 2 * w : w, h);
    paint(c, "#ffffff");
    c.drawImage(a, 0, 0);
    if (p.mode === "Difference") c.globalCompositeOperation = "difference";
    if (p.mode === "Split") {
      c.beginPath();
      c.rect((w * num(p.split, 0, 100)) / 100, 0, w, h);
      c.clip();
    }
    c.drawImage(b, side ? w : 0, 0, w, h);
    return [await png(c, "comparison")];
  }
  for (const f of files) {
    const c = await read(f),
      { width: w, height: h } = c.canvas,
      name = stem(f) + "-" + id;
    if (id === "exif") {
      result.push(
        json(
          { width: w, height: h, bytes: f.size, metadata: await imageInfo(f) },
          name,
        ),
      );
      continue;
    }
    if (id === "tiles") {
      const cols = num(p.cols, 1, w),
        rows = num(p.rows, 1, h);
      check(
        result.length + rows * cols <= 200,
        "Choose at most 200 tiles per batch.",
      );
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const left = Math.floor((x * w) / cols),
            top = Math.floor((y * h) / rows),
            tile = canvas(
              Math.floor(((x + 1) * w) / cols) - left,
              Math.floor(((y + 1) * h) / rows) - top,
            );
          tile.drawImage(c.canvas, -left, -top);
          result.push(await png(tile, name + "-" + (y + 1) + "-" + (x + 1)));
        }
      continue;
    }
    if (id === "padding") {
      const edge = num(p.border),
        pad = num(p.padding),
        m = edge + pad,
        d = canvas(w + 2 * m, h + 2 * m);
      paint(d, p.stroke);
      d.fillStyle = colour(p.colour);
      d.fillRect(edge, edge, w + pad * 2, h + pad * 2);
      d.drawImage(c.canvas, m, m);
      result.push(await png(d, name));
      continue;
    }
    if (id === "dpi") {
      const ppm = integer(Math.round(num(p.dpi, 1, 12000) / 0.0254)),
        bytes = new Uint8Array(await (await encode(c)).arrayBuffer());
      const pieces = [
        bytes.slice(0, 33),
        pngChunk("pHYs", join(ppm, ppm, Uint8Array.of(1))),
      ];
      for (let i = 33; i < bytes.length;) {
        const end = i + 12 + new DataView(bytes.buffer).getUint32(i);
        if (String.fromCharCode(...bytes.slice(i + 4, i + 8)) !== "pHYs")
          pieces.push(bytes.slice(i, end));
        i = end;
      }
      result.push(output(join(...pieces), name + ".png", "image/png"));
      continue;
    }
    if (id === "sample") {
      const x = num(p.x, 0, w - 1),
        y = num(p.y, 0, h - 1),
        rgba = Array.from(c.getImageData(x, y, 1, 1).data);
      result.push(json({ x, y, hex: hex(rgba), rgba }, name));
      continue;
    }
    if (id === "vector") {
      const tracer = (await import("imagetracerjs")).default;
      const ratio = Math.min(1, 1024 / Math.max(w, h)),
        small = scale(
          c.canvas,
          Math.max(1, Math.round(w * ratio)),
          Math.max(1, Math.round(h * ratio)),
        );
      const svg = tracer.imagedataToSVG(
        small.getImageData(0, 0, small.canvas.width, small.canvas.height),
        {
          numberofcolors: num(p.colours, 2, 32),
          pathomit: p.detail === "Fine" ? 1 : p.detail === "Simple" ? 32 : 8,
          viewbox: true,
          scale: 1 / ratio,
        },
      );
      check(svg.includes("<path"), "No paths traced. Try Fine detail.");
      result.push(output(svg, name + ".svg", "image/svg+xml"));
      continue;
    }
    const pixels = c.getImageData(0, 0, w, h),
      data = pixels.data;
    if (id === "histogram") {
      result.push(await png(histogram(data), name));
      continue;
    }
    if (id === "palette") {
      result.push(await png(palette(data, num(p.count, 1, 32)), name));
      continue;
    }
    if (id === "invert") {
      for (let i = 0; i < data.length; i++)
        if (i % 4 !== 3) data[i] = 255 - data[i];
      c.putImageData(pixels, 0, 0);
    } else if (id === "background") {
      if (data[3]) clearBackground(data, w, h, num(p.tolerance, 0, 255));
      c.putImageData(pixels, 0, 0);
      c.globalCompositeOperation = "destination-over";
      paint(c, p.colour);
    } else throw Error("Unsupported image operation.");
    result.push(await png(c, name));
  }
  return result;
}
