import { canvas, encode, read, check } from "./image";
import { output, stem, integer, join } from "./export-helpers";
import type { Params } from "./tools";

async function develop(f: File, p: Params) {
  const { default: Raw } = await import("libraw-wasm");
  const decoder = new Raw();
  const timer = setTimeout(() => decoder.dispose(), 60000);
  try {
    await decoder.open(new Uint8Array(await f.arrayBuffer()), {
      halfSize: p.quality === "Half",
      outputBps: 8,
      useCameraWb: true,
    });
    const img = await decoder.imageData();
    check(
      img && img.bits === 8 && img.colors >= 3,
      "Unsupported RAW sensor or encoding.",
    );
    const c = canvas(img.width, img.height),
      frame = c.createImageData(img.width, img.height);
    for (let i = 0, j = 0; i < frame.data.length; i += 4, j += img.colors) {
      for (let k = 0; k < 3; k++) frame.data[i + k] = img.data[j + k];
      frame.data[i + 3] = 255;
    }
    c.putImageData(frame, 0, 0);
    return c;
  } finally {
    clearTimeout(timer);
    decoder.dispose();
  }
}
async function toneMap(f: File, p: Params) {
  const data = new Uint8Array(await f.arrayBuffer());
  const header = new TextDecoder().decode(data.subarray(0, 4096));
  const match = header.match(/-Y (\d+) \+X (\d+)/);
  check(
    match &&
      +match[1] * +match[2] <= 12000000 &&
      +match[1] > 0 &&
      +match[2] > 0,
    "Choose a standard -Y +X Radiance HDR image up to 12 MP.",
  );
  const c = canvas(+match[2], +match[1]);
  const gain = 2 ** Number(p.exposure);
  check(
    p.exposure.trim() && Math.abs(Number(p.exposure)) <= 16,
    "Set exposure between −16 and 16 stops.",
  );
  const rgb = (await import("parse-hdr")).default(data).data;
  const frame = c.createImageData(c.canvas.width, c.canvas.height);
  check(frame.data.length === rgb.length, "Invalid HDR resolution.");
  for (let i = 0; i < rgb.length; i++) {
    const v = rgb[i] * gain;
    frame.data[i] = i % 4 === 3 ? 255 : 255 * Math.pow(v / (1 + v), 1 / 2.2);
  }
  c.putImageData(frame, 0, 0);
  return c;
}
async function convertProfile(f: File, p: Params) {
  const bitmap = await createImageBitmap(f);
  try {
    const colorSpace = p.profile === "Display P3" ? "display-p3" : "srgb";
    const view = document.createElement("canvas");
    check(
      bitmap.width * bitmap.height <= 24000000 &&
        Math.max(bitmap.width, bitmap.height) <= 16384,
      "Choose an image up to 24 MP.",
    );
    view.width = bitmap.width;
    view.height = bitmap.height;
    const c = view.getContext("2d", { colorSpace });
    check(
      c?.getContextAttributes?.().colorSpace === colorSpace,
      "This browser cannot export the selected colour space.",
    );
    c.drawImage(bitmap, 0, 0);
    return c;
  } finally {
    bitmap.close();
  }
}

// Baseline separated TIFF. One uncompressed strip, chunky 8-bit CMYK.
function separated(c: CanvasRenderingContext2D) {
  const { width: w, height: h } = c.canvas;
  c.globalCompositeOperation = "destination-over";
  c.fillStyle = "white";
  c.fillRect(0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    const max = Math.max(d[i], d[i + 1], d[i + 2]);
    for (let k = i; k < i + 3; k++) d[k] = max ? (255 * (max - d[k])) / max : 0;
    d[i + 3] = 255 - max;
  }
  const short = (n: number) => integer(n, 2, true),
    long = (n: number) => integer(n, 4, true);
  const fields = [
    [256, 4, w],
    [257, 4, h],
    [258, 3, 0],
    [259, 3, 1],
    [262, 3, 5],
    [273, 4, 0],
    [277, 3, 4],
    [278, 4, h],
    [279, 4, d.length],
    [284, 3, 1],
    [332, 3, 1],
  ];
  const bits = 8 + 2 + 12 * fields.length + 4;
  return join(
    short(0x4949),
    short(42),
    long(8),
    short(fields.length),
    ...fields.map(([tag, type, value]) =>
      join(
        short(tag),
        short(type),
        long(tag === 258 ? 4 : 1),
        long(tag === 258 ? bits : tag === 273 ? bits + 8 : value),
      ),
    ),
    long(0),
    ...Array(4).fill(short(8)),
    new Uint8Array(d.buffer),
  );
}
async function rgb(f: File) {
  if (!/\.tiff?$/i.test(f.name) && f.type !== "image/tiff") return read(f);
  const b = new DataView(await f.arrayBuffer()),
    message = "Use a single-strip, little-endian 8-bit CMYK TIFF or a JPEG.";
  const u = (i: number) => b.getUint32(i, true),
    s = (i: number) => b.getUint16(i, true);
  check(b.byteLength >= 10 && s(0) === 0x4949 && s(2) === 42, message);
  const start = u(4),
    fields: Record<number, number> = {};
  check(
    start + 2 <= b.byteLength && start + 2 + 12 * s(start) <= b.byteLength,
    message,
  );
  for (let i = start + 2; i < start + 2 + 12 * s(start); i += 12) {
    if (s(i) === 258) {
      check(
        u(i + 4) === 4 &&
          u(i + 8) + 8 <= b.byteLength &&
          [0, 2, 4, 6].every((offset) => s(u(i + 8) + offset) === 8),
        message,
      );
      fields[258] = 8;
    } else if (u(i + 4) === 1)
      fields[s(i)] = s(i + 2) === 3 ? s(i + 8) : u(i + 8);
  }
  const w = fields[256],
    h = fields[257],
    offset = fields[273];
  check(
    fields[258] === 8 &&
      fields[262] === 5 &&
      fields[277] === 4 &&
      (fields[284] ?? 1) === 1 &&
      (fields[259] ?? 1) === 1 &&
      offset + w * h * 4 <= b.byteLength,
    message,
  );
  const c = canvas(w, h),
    frame = c.createImageData(w, h);
  for (let i = 0; i < frame.data.length; i += 4) {
    const light = 1 - b.getUint8(offset + i + 3) / 255;
    for (let j = 0; j < 3; j++)
      frame.data[i + j] = light * (255 - b.getUint8(offset + i + j));
    frame.data[i + 3] = 255;
  }
  c.putImageData(frame, 0, 0);
  return c;
}
export async function photography(files: File[], id: string, p: Params) {
  const out: File[] = [];
  for (const f of files) {
    const c =
      id === "rawPhoto"
        ? await develop(f, p)
        : id === "hdr"
          ? await toneMap(f, p)
          : id === "profile"
            ? await convertProfile(f, p)
            : await rgb(f);
    if (id === "cmyk" && p.mode === "CMYK TIFF")
      out.push(output(separated(c), stem(f) + "-cmyk.tif", "image/tiff"));
    else {
      const format = id === "rawPhoto" ? p.format : "png";
      out.push(
        output(await encode(c, format), stem(f) + "-" + id + "." + format),
      );
    }
  }
  return out;
}
