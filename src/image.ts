import type { Params } from "./tools";
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
export function num(s: string, min = 0, max = 16384) {
  const n = Number(s);
  check(
    s?.trim() && Number.isInteger(n) && n >= min && n <= max,
    "Enter a whole number between " + min + " and " + max + ".",
  );
  return n;
}
export function validCanvasSize(w: number, h: number) {
  return w > 0 && h > 0 && w <= 16384 && h <= 16384 && w * h <= 24000000;
}
export function canvas(w: number, h: number) {
  check(
    validCanvasSize(w, h),
    "Image exceeds the 24 MP limit or has invalid dimensions.",
  );
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true })!;
}
export function isSvg(file: File) {
  return file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
}

// Load as an image resource only. Never insert uploaded markup into the page.
// A viewBox alone otherwise gets a browser-dependent default viewport.
export async function decodeSvg(file: File) {
  const source = await file.text();
  const invalid =
    "Cannot decode " +
    file.name +
    ". Choose a valid SVG with a size or viewBox.";
  check(!/<!ENTITY/i.test(source), "Choose an SVG without XML entities.");
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  check(svg instanceof SVGSVGElement, invalid);
  const box = svg.viewBox.baseVal;
  const relative = (name: string) => {
    const value = svg.getAttribute(name)?.trim();
    return !value || value === "auto" || value.endsWith("%");
  };
  if (relative("width") && relative("height")) {
    check(box.width > 0 && box.height > 0, invalid);
    svg.setAttribute("width", String(box.width));
    svg.setAttribute("height", String(box.height));
  }
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    }),
  );
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw Error(invalid);
    });
    check(
      validCanvasSize(img.naturalWidth, img.naturalHeight),
      "SVG dimensions must fit within 24 MP and 16,384 px per side.",
    );
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function read(f: File) {
  if (isSvg(f)) {
    const img = await decodeSvg(f);
    const c = canvas(img.naturalWidth, img.naturalHeight);
    c.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight);
    return c;
  }
  const img = await createImageBitmap(f).catch(() => {
    throw Error("Cannot decode " + f.name + " as an image.");
  });
  try {
    const c = canvas(img.width, img.height);
    c.drawImage(img, 0, 0);
    return c;
  } finally {
    img.close();
  }
}
export async function encode(
  c: CanvasRenderingContext2D,
  format = "png",
  q = 0.94,
) {
  const mime = "image/" + (format === "jpg" ? "jpeg" : format);
  if (format === "jpg") {
    c.save();
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = "white";
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.restore();
  }
  return new Promise<Blob>((resolve, reject) =>
    c.canvas.toBlob(
      (b) =>
        b && b.type === mime
          ? resolve(b)
          : reject(Error("Encoder unavailable")),
      mime,
      q,
    ),
  );
}
export function scale(
  src: HTMLCanvasElement | HTMLImageElement,
  w: number,
  h: number,
  fit = "Stretch",
) {
  const c = canvas(w, h);
  c.imageSmoothingQuality = "high";
  if (fit === "Stretch") c.drawImage(src, 0, 0, w, h);
  else {
    const r = (fit === "Cover" ? Math.max : Math.min)(
        w / src.width,
        h / src.height,
      ),
      x = src.width * r,
      y = src.height * r;
    c.fillStyle = "white";
    c.fillRect(0, 0, w, h);
    c.drawImage(src, (w - x) / 2, (h - y) / 2, x, y);
  }
  return c;
}
export function point(
  w: number,
  h: number,
  a: number,
  b: number,
  params: Params,
) {
  const pos = params.position;
  if (pos === "Custom")
    return [
      ((w - a) * num(params.leftPct, 0, 100)) / 100,
      ((h - b) * num(params.topPct, 0, 100)) / 100,
    ];
  const m = Math.min(w, h) * 0.045;
  return pos === "Center"
    ? [(w - a) / 2, (h - b) / 2]
    : [
        pos.endsWith("right") ? w - m - a : m,
        pos.startsWith("Top") ? m : h - m - b,
      ];
}
export function clearBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
) {
  const [r, g, b] = data,
    queue = new Uint32Array(w * h),
    seen = new Uint8Array(w * h);
  let tail = 0;
  function add(i: number) {
    if (seen[i]) return;
    seen[i] = 1;
    const j = i * 4;
    if (
      Math.max(
        Math.abs(data[j] - r),
        Math.abs(data[j + 1] - g),
        Math.abs(data[j + 2] - b),
      ) <= t
    ) {
      queue[tail++] = i;
      data[j + 3] = 0;
    }
  }
  for (let x = 0; x < w; x++) {
    add(x);
    add((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    add(y * w);
    add(y * w + w - 1);
  }
  for (let n = 0; n < tail; n++) {
    const i = queue[n];
    if (i % w) add(i - 1);
    if (i % w < w - 1) add(i + 1);
    if (i >= w) add(i - w);
    if (i < w * (h - 1)) add(i + w);
  }
  check(
    tail < w * h,
    "Background selection covers the entire image. Reduce tolerance.",
  );
}
export function resizeDimensions(w: number, h: number, p: Params) {
  const a = num(p.width),
    b = num(p.height);
  check(a || b, "Specify at least one dimension.");
  const width = a || Math.max(1, Math.round((w * b) / h));
  const height = b || Math.max(1, Math.round((h * a) / w));
  return { width, height };
}

export async function image(f: File, id: string, p: Params, locked = false) {
  // Draw vectors at the final resolution, avoiding a low-resolution bitmap
  // intermediate when enlarging icons or other small artwork.
  if (id === "resize" && isSvg(f)) {
    const svg = await decodeSvg(f);
    const { width, height } = resizeDimensions(
      svg.naturalWidth,
      svg.naturalHeight,
      p,
    );
    return encode(scale(svg, width, height, p.fit));
  }
  let c = await read(f);
  const src = c.canvas,
    { width: w, height: h } = src;
  if (id === "flip") {
    c = canvas(w, h);
    const horizontal = p.axis === "Horizontal";
    c.translate(horizontal ? w : 0, horizontal ? 0 : h);
    c.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
    c.drawImage(src, 0, 0);
  }
  if (id === "upscale") {
    const n = num(p.factor, 2, 4);
    c = scale(src, w * n, h * n);
  }
  if (id === "obscure") {
    const n = num(p.amount, 1, 100);
    c = canvas(w, h);
    if (p.mode === "Blur") {
      c.filter = "blur(" + n + "px)";
      c.drawImage(src, 0, 0);
    } else {
      const tiny = scale(
        src,
        Math.max(1, Math.ceil(w / n)),
        Math.max(1, Math.ceil(h / n)),
      );
      c.imageSmoothingEnabled = false;
      c.drawImage(tiny.canvas, 0, 0, w, h);
    }
  }
  if (id === "editor") {
    c = canvas(w, h);
    c.filter =
      "brightness(" +
      num(p.brightness, 0, 300) +
      "%) contrast(" +
      num(p.contrast, 0, 300) +
      "%) saturate(" +
      num(p.saturation, 0, 300) +
      "%)";
    c.drawImage(src, 0, 0);
    const k = num(p.sharpness, 0, 100) / 100;
    if (k) {
      const im = c.getImageData(0, 0, w, h),
        d = im.data,
        o = d.slice();
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++)
          for (let j = 0; j < 3; j++) {
            const i = (y * w + x) * 4 + j;
            d[i] =
              o[i] * (1 + 4 * k) -
              k * (o[i - 4] + o[i + 4] + o[i - 4 * w] + o[i + 4 * w]);
          }
      c.putImageData(im, 0, 0);
    }
  }
  if (id === "resize") {
    const { width, height } = resizeDimensions(w, h, p);
    check(
      validCanvasSize(width, height),
      "Requested resize exceeds the 24 MP or 16,384 px per-side limit. Reduce the dimensions.",
    );
    c = scale(src, width, height, p.fit);
  }
  if (id === "crop") {
    const x = num(p.x),
      y = num(p.y),
      a = num(p.width, 1),
      b = num(p.height, 1);
    check(
      x + a <= w && y + b <= h,
      "Crop exceeds " + w + " × " + h + " image.",
    );
    c = canvas(a, b);
    c.drawImage(src, -x, -y);
  }
  if (id === "rotate") {
    const d = +p.degrees;
    c = d === 180 ? canvas(w, h) : canvas(h, w);
    c.translate(c.canvas.width / 2, c.canvas.height / 2);
    c.rotate((d * Math.PI) / 180);
    c.drawImage(src, -w / 2, -h / 2);
  }
  if (id === "remove" || id === "scan") {
    const frame = c.getImageData(0, 0, w, h),
      d = frame.data;
    if (id === "remove") clearBackground(d, w, h, num(p.tolerance, 0, 255));
    else {
      const t = num(p.threshold, 0, 255);
      for (let i = 0; i < d.length; i += 4)
        d[i] =
          d[i + 1] =
          d[i + 2] =
            d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114 < t ? 0 : 255;
    }
    c.putImageData(frame, 0, 0);
  }
  if (id === "watermark") {
    c.font = "bold " + Math.round(Math.min(w, h) * 0.08) + "px sans-serif";
    c.textBaseline = "top";
    c.globalAlpha = num(p.opacity, 1, 100) / 100;
    const [x, y] = point(
      w,
      h,
      Math.min(c.measureText(p.text).width, 0.9 * w),
      Math.min(w, h) * 0.08,
      p,
    );
    c.strokeStyle = "white";
    c.strokeText(p.text, x, y, w * 0.9);
    c.fillText(p.text, x, y, w * 0.9);
  }
  if (id === "compress") {
    const max = num(p.maxKB, 1, 100000) * 1000,
      min = num(p.minKB, 0, 100000) * 1000;
    check(min <= max, "Minimum exceeds maximum.");
    for (let i = 0; i < (locked ? 1 : 12); i++) {
      let lo = 0.2,
        hi = 1,
        best: Blob | undefined;
      for (let j = 0; j < 9; j++) {
        const q = j ? (lo + hi) / 2 : 1,
          b = await encode(c, p.format, q);
        if (b.size <= max) {
          best = b;
          lo = q;
          if (q === 1) break;
        } else hi = q;
      }
      if (best && best.size >= min) return best;
      if (best) break;
      c = scale(
        src,
        Math.ceil(w * 0.75 ** (i + 1)),
        Math.ceil(h * 0.75 ** (i + 1)),
      );
    }
    throw Error(
      "Cannot meet the requested size range. Relax the limits or change dimensions.",
    );
  }
  return encode(c, p.format, p.quality ? num(p.quality, 1, 100) / 100 : 0.94);
}
