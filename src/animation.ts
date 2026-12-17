import { parseGIF, decompressFrame } from "gifuct-js";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { canvas, check, encode, num, read } from "./image";
import { join, ascii, integer, pngChunk, output, stem } from "./export-helpers";
import type { Params } from "./tools";
type Frame = { image: HTMLCanvasElement; delay: number };
const le = (n: number, size = 4) => integer(n, size, true);
const chunk = (name: string, data: Uint8Array) =>
  join(
    ascii(name),
    le(data.length),
    data,
    ...(data.length % 2 ? [Uint8Array.of(0)] : []),
  );
async function webp(frames: Frame[], plays: number) {
  const { width: w, height: h } = frames[0].image;
  const dims = join(le(w - 1, 3), le(h - 1, 3));
  const parts = [
    ascii("WEBP"),
    chunk("VP8X", join(le(18), dims)),
    chunk("ANIM", join(le(0), le(plays, 2))),
  ];
  for (const { image, delay } of frames) {
    const b = new Uint8Array(
      await (await encode(image.getContext("2d")!, "webp")).arrayBuffer(),
    );
    const pieces = [new Uint8Array(6), dims, le(delay, 3), Uint8Array.of(2)];
    for (let i = 12; i + 8 <= b.length;) {
      const len = new DataView(b.buffer).getUint32(i + 4, true),
        end = i + 8 + len + (len % 2);
      if (
        ["VP8 ", "VP8L", "ALPH"].includes(
          String.fromCharCode(...b.slice(i, i + 4)),
        )
      )
        pieces.push(b.slice(i, end));
      i = end;
    }
    check(pieces.length > 4, "This browser cannot encode WebP.");
    parts.push(chunk("ANMF", join(...pieces)));
  }
  const body = join(...parts);
  return output(
    join(ascii("RIFF"), le(body.length), body),
    "animation.webp",
    "image/webp",
  );
}
async function apng(frames: Frame[], plays: number) {
  const { zlibSync } = await import("fflate");
  const { width: w, height: h } = frames[0].image,
    dims = join(integer(w), integer(h));
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    pngChunk("IHDR", join(dims, Uint8Array.of(8, 6, 0, 0, 0))),
    pngChunk("acTL", join(integer(frames.length), integer(plays))),
  ];
  let sequence = 0;
  for (const { image, delay } of frames) {
    parts.push(
      pngChunk(
        "fcTL",
        join(
          integer(sequence++),
          dims,
          new Uint8Array(8),
          integer(delay, 2),
          integer(1000, 2),
          integer(0, 2),
        ),
      ),
    );
    const pixels = image.getContext("2d")!.getImageData(0, 0, w, h).data,
      stride = w * 4,
      scanlines = new Uint8Array((stride + 1) * h);
    for (let i = 0; i < h; i++)
      scanlines.set(
        pixels.subarray(i * stride, (i + 1) * stride),
        i * (stride + 1) + 1,
      );
    const data = zlibSync(scanlines);
    parts.push(
      sequence === 1
        ? pngChunk("IDAT", data)
        : pngChunk("fdAT", join(integer(sequence++), data)),
    );
  }
  return output(
    join(...parts, pngChunk("IEND", new Uint8Array())),
    "animation.png",
    "image/png",
  );
}
export async function decodeGif(f: File) {
  const gif = parseGIF(await f.arrayBuffer()),
    { width: w, height: h } = gif.lsd;
  const n = gif.frames.filter((x) => "image" in x).length;
  check(
    gif.header.signature === "GIF" &&
      n > 0 &&
      n <= 200 &&
      w * h * n <= 32000000,
    "Choose a GIF up to 200 frames and 32 MP total.",
  );
  const c = canvas(w, h),
    frames: Frame[] = [];
  let repeats = -1;
  for (const item of gif.frames) {
    if ("application" in item) {
      const a = item.application;
      if (a.id.startsWith("NETSCAPE"))
        repeats = a.blocks[1] + 256 * a.blocks[2];
      continue;
    }
    if (!("image" in item)) continue;
    const { left, top, width, height } = item.image.descriptor;
    check(left + width <= w && top + height <= h, "Invalid GIF frame size.");
    const frame = decompressFrame(item, gif.gct, true);
    const prev = frame.disposalType === 3 ? c.getImageData(0, 0, w, h) : null;
    const patch = canvas(width, height);
    patch.putImageData(
      new ImageData(new Uint8ClampedArray(frame.patch), width, height),
      0,
      0,
    );
    c.drawImage(patch.canvas, left, top);
    const snapshot = canvas(w, h);
    snapshot.drawImage(c.canvas, 0, 0);
    frames.push({ image: snapshot.canvas, delay: frame.delay || 100 });
    if (frame.disposalType === 2) c.clearRect(left, top, width, height);
    else if (prev) c.putImageData(prev, 0, 0);
  }
  return { frames, repeats };
}
function encodeGif(frames: Frame[], repeats: number) {
  const gif = GIFEncoder();
  for (const { image, delay } of frames) {
    const { width: w, height: h } = image,
      pixels = image.getContext("2d")!.getImageData(0, 0, w, h).data;
    const palette = quantize(pixels, 255),
      indices = applyPalette(pixels, palette),
      transparentIndex = palette.length;
    palette.push([0, 0, 0]);
    for (let i = 0; i < indices.length; i++)
      if (pixels[4 * i + 3] < 128) indices[i] = transparentIndex;
    gif.writeFrame(indices, w, h, {
      palette,
      delay,
      repeat: repeats,
      transparent: true,
      transparentIndex,
      dispose: 2,
    });
  }
  gif.finish();
  return gif.bytes();
}
export function caption(c: CanvasRenderingContext2D, p: Params) {
  const size = num(p.size, 1, 500),
    { width: w, height: h } = c.canvas;
  c.font = "bold " + size + "px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const width = Math.min(w, c.measureText(p.text).width),
    x = width / 2 + ((w - width) * num(p.leftPct, 0, 100)) / 100,
    y = size / 2 + ((h - size) * num(p.topPct, 0, 100)) / 100;
  c.lineWidth = Math.max(1, size / 10);
  c.strokeStyle = "black";
  c.fillStyle = "white";
  c.strokeText(p.text, x, y, w);
  c.fillText(p.text, x, y, w);
}
export async function animation(files: File[], id: string, p: Params) {
  if (id === "makeWebp" || id === "makeApng") {
    check(
      files.length >= 2 && files.length <= 200,
      "Add 2 to 200 still images.",
    );
    const frames: Frame[] = [];
    const delay = num(p.delay, 10, 60000),
      repeat = num(p.loops, 0, 65534);
    for (const f of files) {
      const img = (await read(f)).canvas,
        { width: w, height: h } = frames[0]?.image ?? img;
      check(
        w * h * files.length <= 32000000,
        "Limit animation to 32 MP across frames.",
      );
      const c = canvas(w, h),
        r = Math.min(w / img.width, h / img.height);
      c.drawImage(
        img,
        (w - img.width * r) / 2,
        (h - img.height * r) / 2,
        img.width * r,
        img.height * r,
      );
      frames.push({ image: c.canvas, delay });
    }
    return [
      await (id === "makeWebp" ? webp : apng)(frames, repeat ? repeat + 1 : 0),
    ];
  }
  const results: File[] = [];
  for (const f of files) {
    let { frames, repeats } = await decodeGif(f);
    if (id === "gWebp") {
      const file = await webp(
        frames,
        repeats === 0 ? 0 : Math.min(65535, repeats < 0 ? 1 : repeats + 1),
      );
      results.push(output(file, stem(f) + ".webp"));
      continue;
    }
    if (id === "gReverse") frames.reverse();
    if (id === "gLoop") repeats = num(p.loops, 0, 65535);
    if (id === "gEdit" && p.order !== "all") {
      const list = p.order.split(",");
      check(
        list.length <= 200 &&
          list.length * frames[0].image.width * frames[0].image.height <=
            32000000,
        "Too many output frames.",
      );
      frames = list.map((n) => frames[num(n, 1, frames.length) - 1]);
    }
    for (const frame of frames) {
      if (id === "gEdit" && num(p.delay, 0, 60000)) frame.delay = +p.delay;
      if (id === "gSpeed")
        frame.delay = Math.min(
          655350,
          Math.max(10, Math.round(frame.delay / +p.rate)),
        );
      if (id === "gText") caption(frame.image.getContext("2d")!, p);
      if (id === "gRotate") {
        const { width: w, height: h } = frame.image,
          c = p.degrees === "180" ? canvas(w, h) : canvas(h, w);
        c.translate(c.canvas.width / 2, c.canvas.height / 2);
        c.rotate((+p.degrees * Math.PI) / 180);
        c.drawImage(frame.image, -w / 2, -h / 2);
        frame.image = c.canvas;
      }
    }
    results.push(
      output(
        encodeGif(frames, repeats),
        stem(f) + "-" + id + ".gif",
        "image/gif",
      ),
    );
  }
  return results;
}
