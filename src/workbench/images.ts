import { collection, field as f, number, count, check } from "./core";
import type { Params, Field } from "../tools";
import { read, encode, canvas } from "../image";
const { tools, add } = collection("Images", "design", "image svg", "");
export default tools;
type Ctx = CanvasRenderingContext2D;
type Paint = (ctx: Ctx, p: Params, w: number, h: number) => Ctx;
function image(
  id: string,
  label: string,
  hint: string,
  paint: Paint,
  fields: Field[] = [],
) {
  add(
    id,
    label,
    hint,
    async (_, p, file) => {
      const c = await read(file),
        { width: w, height: h } = c.canvas;
      check(w * h <= 12000000, "Use an image up to 12 megapixels.");
      return encode(paint(c, p, w, h));
    },
    fields,
    "image",
  );
}
function pixels(
  id: string,
  label: string,
  hint: string,
  prepare: (
    p: Params,
    w: number,
    h: number,
  ) => (data: Uint8ClampedArray, i: number, y: number) => void,
  fields: Field[] = [],
) {
  image(
    id,
    label,
    hint,
    (c, p, w, h) => {
      const frame = c.getImageData(0, 0, w, h),
        a = frame.data,
        fn = prepare(p, w, h);
      for (let i = 0; i < a.length; i += 4)
        fn(a, i, 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]);
      c.putImageData(frame, 0, 0);
      return c;
    },
    fields,
  );
}
function rgb(s: string) {
  check(/^#[0-9a-f]{6}$/i.test(s), "Use a six-digit HEX colour.");
  return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
}
pixels(
  "monochrome",
  "Grayscale image",
  "Convert colour to perceptual grayscale.",
  () => (a, i, y) => {
    a[i] = a[i + 1] = a[i + 2] = y;
  },
);
pixels(
  "sepia",
  "Sepia photograph",
  "Give a photo a warm, antique finish.",
  () => (a, i) => {
    const r = a[i],
      g = a[i + 1],
      b = a[i + 2];
    a[i] = 0.393 * r + 0.769 * g + 0.189 * b;
    a[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b;
    a[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b;
  },
);
pixels(
  "duotone",
  "Duotone image",
  "Map shadows and highlights to two colours.",
  (p) => {
    const low = rgb(p.dark),
      high = rgb(p.light);
    return (a, i, y) => {
      for (let j = 0; j < 3; j++)
        a[i + j] = low[j] + ((high[j] - low[j]) * y) / 255;
    };
  },
  [f("dark", "Shadow HEX", "#192052"), f("light", "Highlight HEX", "#FFCE91")],
);
pixels(
  "poster",
  "Posterise image",
  "Reduce the number of levels per channel.",
  (p) => {
    const k = 255 / (count(p.levels, 128, 2) - 1);
    return (a, i) => {
      for (let j = i; j < i + 3; j++) a[j] = Math.round(a[j] / k) * k;
    };
  },
  [f("levels", "Levels", 5)],
);
pixels(
  "gamma",
  "Gamma correction",
  "Adjust midtones with a power curve.",
  (p) => {
    const g = 1 / number(p.gamma, 0.1, 10),
      lut = Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** g);
    return (a, i) => {
      for (let j = i; j < i + 3; j++) a[j] = lut[a[j]];
    };
  },
  [f("gamma", "Gamma", 1.5)],
);
pixels(
  "channel",
  "Extract colour channel",
  "Isolate one colour or alpha channel as grayscale.",
  (p) => {
    const k = ["Red", "Green", "Blue", "Alpha"].indexOf(p.channel);
    return (a, i) => {
      a[i] = a[i + 1] = a[i + 2] = a[i + k];
      a[i + 3] = 255;
    };
  },
  [f("channel", "Channel", "Red", "Green", "Blue", "Alpha")],
);
pixels(
  "swapChannels",
  "Swap colour channels",
  "Reorder the red, green and blue planes.",
  (p) => {
    const [r, g, b] = Array.from(p.order, (x) => "RGB".indexOf(x));
    return (a, i) => {
      const x = a[i + r],
        y = a[i + g],
        z = a[i + b];
      a[i] = x;
      a[i + 1] = y;
      a[i + 2] = z;
    };
  },
  [f("order", "New channel order", "BGR", "BRG", "GBR", "GRB", "RBG")],
);
pixels(
  "colorKey",
  "Make a colour transparent",
  "Remove pixels near a chosen colour throughout the image.",
  (p) => {
    const [r, g, b] = rgb(p.key),
      d = number(p.distance, 0, 442) ** 2;
    return (a, i) => {
      if ((a[i] - r) ** 2 + (a[i + 1] - g) ** 2 + (a[i + 2] - b) ** 2 <= d)
        a[i + 3] = 0;
    };
  },
  [f("key", "Key HEX", "#FFFFFF"), f("distance", "RGB distance", 35)],
);
pixels(
  "swapColor",
  "Replace image colour",
  "Change matching pixels to a new colour.",
  (p) => {
    const [r, g, b] = rgb(p.from),
      to = rgb(p.to),
      d = number(p.distance, 0, 442) ** 2;
    return (a, i) => {
      if ((a[i] - r) ** 2 + (a[i + 1] - g) ** 2 + (a[i + 2] - b) ** 2 <= d)
        a.set(to, i);
    };
  },
  [
    f("from", "Original HEX", "#FFFFFF"),
    f("to", "New HEX", "#FFDB34"),
    f("distance", "RGB distance", 48),
  ],
);
pixels(
  "imageOpacity",
  "Image opacity",
  "Scale the opacity of every pixel for layering.",
  (p) => {
    const t = number(p.alpha, 0, 100) / 100;
    return (a, i) => {
      a[i + 3] *= t;
    };
  },
  [f("alpha", "Opacity (%)", 60)],
);
pixels(
  "vignette",
  "Photo vignette",
  "Shade the corners around the image centre.",
  (p, w, h) => {
    const t = number(p.strength, 0, 100) / 100;
    return (a, i) => {
      const n = i / 4,
        k =
          1 -
          t *
            ((((n % w) + 0.5) / w - 0.5) ** 2 +
              ((Math.floor(n / w) + 0.5) / h - 0.5) ** 2) *
            2;
      for (let j = i; j < i + 3; j++) a[j] *= k;
    };
  },
  [f("strength", "Strength (%)", 80)],
);
pixels(
  "solarize",
  "Solarise image",
  "Invert the highlights above a brightness threshold.",
  (p) => {
    const t = number(p.cutoff, 0, 255);
    return (a, i, y) => {
      if (y > t) for (let j = i; j < i + 3; j++) a[j] = 255 - a[j];
    };
  },
  [f("cutoff", "Highlight threshold", 130)],
);
pixels(
  "dither",
  "Ordered dithering",
  "Convert to two tones with a Bayer dot pattern.",
  (_, w) => {
    const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    return (a, i, y) => {
      const n = i / 4;
      a[i] =
        a[i + 1] =
        a[i + 2] =
          y > (matrix[(Math.floor(n / w) % 4) * 4 + ((n % w) % 4)] + 0.5) * 16
            ? 255
            : 0;
    };
  },
);
image(
  "edgeMap",
  "Edge detection",
  "Trace changes in brightness with a Sobel filter.",
  (c, _, w, h) => {
    const frame = c.getImageData(0, 0, w, h),
      d = frame.data,
      v = new Uint8Array(w * h);
    for (let i = 0; i < v.length; i++)
      v[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    for (let i = 0; i < v.length; i++) {
      const x = i % w,
        y = Math.floor(i / w);
      let value = 0;
      if (x && y && x < w - 1 && y < h - 1) {
        const u = i - w,
          b = i + w;
        value = Math.hypot(
          v[u + 1] +
            2 * v[i + 1] +
            v[b + 1] -
            v[u - 1] -
            2 * v[i - 1] -
            v[b - 1],
          v[b - 1] + 2 * v[b] + v[b + 1] - v[u - 1] - 2 * v[u] - v[u + 1],
        );
      }
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = value;
    }
    c.putImageData(frame, 0, 0);
    return c;
  },
);
image(
  "trimAlpha",
  "Trim transparent margins",
  "Remove empty outer rows and columns.",
  (c, _, w, h) => {
    const d = c.getImageData(0, 0, w, h).data;
    let l = w,
      t = h,
      r = -1,
      b = -1;
    for (let i = 0; i < w * h; i++)
      if (d[4 * i + 3]) {
        const x = i % w,
          y = Math.floor(i / w);
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
    check(r >= 0, "This image is completely transparent.");
    const out = canvas(r - l + 1, b - t + 1);
    out.drawImage(c.canvas, -l, -t);
    return out;
  },
);
image(
  "flattenAlpha",
  "Flatten transparency",
  "Put an opaque solid colour behind transparent pixels.",
  (c, p, w, h) => {
    rgb(p.fill);
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = p.fill;
    c.fillRect(0, 0, w, h);
    return c;
  },
  [f("fill", "Background HEX", "#FFFFFF")],
);
image(
  "roundImage",
  "Round image corners",
  "Cut rounded corners with transparent edges.",
  (c, p, w, h) => {
    const out = canvas(w, h);
    out.beginPath();
    out.roundRect(0, 0, w, h, (Math.min(w, h) * number(p.radius, 0, 50)) / 100);
    out.clip();
    out.drawImage(c.canvas, 0, 0);
    return out;
  },
  [f("radius", "Radius (%)", 15)],
);
image(
  "tilePattern",
  "Repeat image pattern",
  "Tile an image into a larger pattern sheet.",
  (c, p, w, h) => {
    const cols = count(p.cols, 20),
      rows = count(p.rows, 20),
      out = canvas(w * cols, h * rows);
    out.fillStyle = out.createPattern(c.canvas, "repeat")!;
    out.fillRect(0, 0, w * cols, h * rows);
    return out;
  },
  [f("cols", "Columns", 2), f("rows", "Rows", 2)],
);
image(
  "reflection",
  "Mirror reflection",
  "Add a fading reflection below the photo.",
  (c, _, w, h) => {
    const out = canvas(w, h * 2);
    out.translate(0, h * 2);
    out.scale(1, -1);
    out.drawImage(c.canvas, 0, 0);
    out.resetTransform();
    const g = out.createLinearGradient(0, h, 0, h * 2);
    g.addColorStop(0, "#0008");
    g.addColorStop(1, "#0000");
    out.globalCompositeOperation = "destination-in";
    out.fillStyle = g;
    out.fillRect(0, h, w, h);
    out.globalCompositeOperation = "source-over";
    out.drawImage(c.canvas, 0, 0);
    return out;
  },
);
image(
  "straighten",
  "Straighten photograph",
  "Rotate by a precise angle on a transparent canvas.",
  (c, p, w, h) => {
    const t = (number(p.angle, -180, 180) * Math.PI) / 180,
      x = Math.abs(Math.cos(t)),
      y = Math.abs(Math.sin(t)),
      out = canvas(
        Math.ceil(w * x + h * y - 1e-8),
        Math.ceil(w * y + h * x - 1e-8),
      );
    out.translate(out.canvas.width / 2, out.canvas.height / 2);
    out.rotate(t);
    out.drawImage(c.canvas, -w / 2, -h / 2);
    return out;
  },
  [f("angle", "Degrees clockwise", 5)],
);
image(
  "overlayGrid",
  "Draw image grid",
  "Overlay a visible composition grid.",
  (c, p, w, h) => {
    const n = count(p.divisions, 100, 2);
    rgb(p.ink);
    c.strokeStyle = p.ink;
    c.lineWidth = Math.max(1, Math.min(w, h) / 400);
    for (let i = 1; i < n; i++) {
      c.moveTo((w * i) / n, 0);
      c.lineTo((w * i) / n, h);
      c.moveTo(0, (h * i) / n);
      c.lineTo(w, (h * i) / n);
    }
    c.stroke();
    return c;
  },
  [f("divisions", "Divisions", 3), f("ink", "Line HEX", "#FFFFFF")],
);
image(
  "imageShadow",
  "Image drop shadow",
  "Cast a soft shadow on a transparent canvas.",
  (c, p, w, h) => {
    const n = count(p.blur, 150),
      pad = 3 * n,
      out = canvas(w + 2 * pad, h + 2 * pad);
    out.shadowColor = "#0008";
    out.shadowBlur = n;
    out.shadowOffsetY = n / 2;
    out.drawImage(c.canvas, pad, pad);
    return out;
  },
  [f("blur", "Shadow blur in pixels", 14)],
);
