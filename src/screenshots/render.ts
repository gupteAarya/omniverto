import { device } from "./templates";
import { isDevice } from "./model";
import type { Params } from "../tools";
import { canvas, check, encode, read } from "../image";
import { fileKind } from "../workflow";
import { socialCard, windowBar } from "./templates";
import {
  clamp,
  dimensions,
  layers,
  papers,
  codeExample,
  postExample,
  screenshot,
  template,
  isPost,
  type Layer,
} from "./model";

type Ctx = CanvasRenderingContext2D;
export type Source = { image?: HTMLCanvasElement; code?: string };
export type Box = { x: number; y: number; w: number; h: number };
export async function source(file?: File): Promise<Source> {
  if (!file) return {};
  check(
    screenshot.inputs.includes(fileKind(file)),
    "Choose a screenshot or a code file.",
  );
  if (["image", "svg"].includes(fileKind(file)))
    return { image: (await read(file)).canvas };
  check(file.size <= 24000, "Choose a code sample of 24 KB or less.");
  return { code: await file.text() };
}
export function cropBox(p: Params, img: HTMLCanvasElement) {
  if (p.crop === "Full") return { x: 0, y: 0, w: img.width, h: img.height };
  const [x, y, w, h] = p.crop.split(",").map(Number);
  check(
    [x, y, w, h].every(Number.isInteger) &&
      x >= 0 &&
      y >= 0 &&
      w > 0 &&
      h > 0 &&
      x + w <= img.width &&
      y + h <= img.height,
    "Crop outside this image. Reset the crop.",
  );
  return { x, y, w, h };
}
function rect(c: Ctx, b: Box, r: number) {
  c.beginPath();
  c.roundRect(b.x, b.y, b.w, b.h, r);
}
function plate(c: Ctx, b: Box, r: number, shadow: boolean, fill: string) {
  c.save();
  if (shadow) {
    c.shadowColor = "#15101f4f";
    c.shadowBlur = Math.min(b.w, b.h) * 0.08;
    c.shadowOffsetY = c.shadowBlur * 0.45;
  }
  rect(c, b, r);
  c.fillStyle = fill;
  c.fill();
  c.restore();
}
const sans = '"Inter Variable", Arial, sans-serif';
function codeLine(c: Ctx, line: string, x: number, y: number, dark: boolean) {
  const colors = dark
    ? ["#bb9eff", "#a1ebbf", "#ffbc82", "#939bbe", "#ffe078", "#e9efff"]
    : ["#7628af", "#0a7546", "#b94600", "#596681", "#994300", "#1b2537"];
  const parts =
    line.match(
      /\/\/.*|# .*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`|\w+|\s+|[^\w\s]/gu,
    ) ?? [];
  parts.forEach((t, i) => {
    c.fillStyle =
      colors[
        /^(const|let|var|return|import|from|export|class|function|def|async|await|if|else|for|while|true|false|new|as|in|of|type|interface)$/.test(
          t,
        )
          ? 0
          : /^["'`]/.test(t)
            ? 1
            : /^\d/.test(t)
              ? 2
              : /^(\/\/|# )/.test(t)
                ? 3
                : parts[i + 1] === "("
                  ? 4
                  : 5
      ];
    c.fillText(t, x, y);
    x += c.measureText(t).width;
  });
}
function wrap(c: Ctx, s: string, width: number) {
  return s.split("\n").flatMap((line) => {
    const result: string[] = [];
    let row = "";
    for (const word of line.split(/(\s+)/)) {
      if (row && c.measureText(row + word).width > width) {
        result.push(row.trimEnd());
        row = "";
      }
      if (c.measureText(word).width > width) {
        for (const char of word) {
          if (c.measureText(row + char).width > width) {
            result.push(row);
            row = "";
          }
          row += char;
        }
      } else row += word;
    }
    return [...result, row.trimEnd()];
  });
}
function textCard(c: Ctx, p: Params, text: string, area: Box, r: number) {
  const dark = p.theme === "Dark",
    code = p.mode === "Code";
  check(text.trim() && text.length <= 8000, "Enter up to 8,000 characters.");
  const body = text.replace(/\r\n?/g, "\n").replaceAll("\t", "  ");
  const font = code ? "ui-monospace, Menlo, Consolas, monospace" : sans;
  const unit = Math.min(area.w, area.h);
  let rows: string[] = [],
    size = unit * (code ? 0.066 : 0.09);
  for (let n = 0; n < 35; n++) {
    c.font = (code ? "500 " : "600 ") + size + "px " + font;
    rows = code ? body.split("\n") : wrap(c, body, area.w - size * 2.8);
    if (
      (rows.length * 1.5 + 3.6) * size <= area.h &&
      rows.every((row) => c.measureText(row).width <= area.w - size * 2.8)
    )
      break;
    size *= 0.92;
  }
  check(
    size >= unit * 0.012 &&
      (rows.length * 1.5 + 3.6) * size <= area.h &&
      rows.every((row) => c.measureText(row).width <= area.w - size * 2.8),
    "Shorten the text or choose a wider canvas.",
  );
  const h = (rows.length * 1.5 + 3.6) * size,
    b = { ...area, y: area.y + (area.h - h) / 2, h };
  plate(c, b, r, p.shadow === "On", dark ? "#171a29" : "#fff");
  const x = b.x + size * 1.4;
  if (code) {
    windowBar(c, p, b, size * 2.35);
    c.font = "500 " + size + "px " + font;
  } else {
    c.fillStyle = "#ffeb55";
    c.fillRect(x, b.y + size * 0.95, 1.6 * size, size * 0.32);
  }
  c.textBaseline = "middle";
  rows.forEach((s, i) => {
    const y = b.y + size * (2.96 + i * 1.5);
    if (code) codeLine(c, s, x, y, dark);
    else {
      c.fillStyle = dark ? "white" : "#14151d";
      c.fillText(s, x, y);
    }
  });
}
function annotate(c: Ctx, l: Layer, w: number, h: number): Box {
  const x = (l.x * w) / 100,
    y = (l.y * h) / 100,
    x2 = (l.x2 * w) / 100,
    y2 = (l.y2 * h) / 100;
  const size = (Math.min(w, h) * l.size) / 100;
  if (l.type === "Number" || l.type === "Magnify") {
    const r = Math.max(1, size);
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    if (l.type === "Number") {
      c.fillStyle = l.ink;
      c.fill();
      c.fillStyle = ["#ffffff", "#ffeb55"].includes(l.ink) ? "black" : "white";
      c.font = "750 " + r + "px " + sans;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(l.text, x, y, r * 1.7);
    } else {
      c.save();
      c.clip();
      c.drawImage(
        c.canvas,
        x - r / 2,
        y - r / 2,
        r,
        r,
        x - r,
        y - r,
        r * 2,
        r * 2,
      );
      c.restore();
      c.lineWidth = r * 0.06;
      c.strokeStyle = l.ink;
      c.stroke();
    }
    return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
  }
  if (l.type === "Pen") {
    const pts = l.points!.map(([a, b]) => [
      x + (a * w) / 100,
      y + (b * h) / 100,
    ]);
    c.strokeStyle = l.ink;
    c.lineWidth = size;
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    pts.forEach(([a, b]) => c.lineTo(a, b));
    c.stroke();
    const xs = pts.map((a) => a[0]),
      ys = pts.map((a) => a[1]),
      minX = Math.min(...xs),
      minY = Math.min(...ys);
    return {
      x: minX - size / 2,
      y: minY - size / 2,
      w: Math.max(...xs) - minX + size,
      h: Math.max(...ys) - minY + size,
    };
  }
  if (l.type === "Redact" || l.type === "Mosaic") {
    const a = Math.floor(Math.min(x, x2)),
      b = Math.floor(Math.min(y, y2));
    const width = Math.max(1, Math.ceil(Math.max(x, x2)) - a),
      height = Math.max(1, Math.ceil(Math.max(y, y2)) - b);
    if (l.type === "Redact") {
      c.fillStyle = l.ink;
      c.fillRect(a, b, width, height);
    } else {
      const block = Math.max(4, size);
      const small = canvas(
        Math.max(1, Math.round(width / block)),
        Math.max(1, Math.round(height / block)),
      );
      small.drawImage(
        c.canvas,
        a,
        b,
        width,
        height,
        0,
        0,
        small.canvas.width,
        small.canvas.height,
      );
      c.imageSmoothingEnabled = false;
      c.clearRect(a, b, width, height);
      c.drawImage(small.canvas, a, b, width, height);
    }
    return { x: a, y: b, w: width, h: height };
  }
  if (l.type !== "Caption") {
    if (l.dashed) c.setLineDash([size * 3, size * 2]);
    c.lineWidth = size;
    c.strokeStyle = l.ink;
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    if (l.type === "Box") c.rect(x, y, x2 - x, y2 - y);
    else {
      const a = Math.atan2(y2 - y, x2 - x),
        len = Math.min(4 * size, Math.hypot(x2 - x, y2 - y) * 0.45);
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      for (const angle of [a + 0.58, a - 0.58]) {
        c.moveTo(x2, y2);
        c.lineTo(x2 - len * Math.cos(angle), y2 - len * Math.sin(angle));
      }
    }
    c.stroke();
    return {
      x: Math.min(x, x2),
      y: Math.min(y, y2),
      w: Math.abs(x2 - x),
      h: Math.abs(y2 - y),
    };
  }
  const family =
    l.face === "Serif"
      ? "Georgia,serif"
      : l.face === "Mono"
        ? "monospace"
        : sans;
  c.font =
    (l.face === "Italic"
      ? "italic 600 "
      : l.face === "Bold"
        ? "800 "
        : "500 ") +
    size +
    "px " +
    family;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const rows = wrap(c, l.text, w * 0.93),
    line = size * 1.2,
    height = rows.length * line;
  const width = Math.max(size, ...rows.map((row) => c.measureText(row).width));
  rows.forEach((row, i) => {
    const cy = y - height / 2 + line * (i + 0.5);
    if (l.highlight && row) {
      const len = c.measureText(row).width + size * 0.32;
      c.fillStyle = "#ffeb55";
      c.beginPath();
      for (const [u, v] of [
        [0, 0.11],
        [0.08, 0.04],
        [0.07, 0.07],
        [0.95, 0],
        [1, 0.06],
        [0.98, 0.13],
        [1, 0.25],
        [0.99, 0.81],
        [1, 0.93],
        [0.34, 0.99],
        [0, 1],
        [0.02, 0.89],
        [0, 0.68],
        [0.01, 0.3],
      ]) {
        c.lineTo(x + len * (u - 0.5), cy + size * (v * 0.83 - 0.32));
      }
      c.closePath();
      c.fill();
    }
    c.fillStyle = l.ink;
    c.fillText(row, x, cy);
  });
  return { x: x - width / 2, y: y - height / 2, w: width, h: height };
}
export function outputSize(p: Params, input?: Source): [number, number] {
  if (input?.image && template(p, true) === "Raw" && p.preset === "Automatic") {
    const crop = cropBox(p, input.image);
    return [crop.w, crop.h];
  }
  return dimensions(p);
}
export function paint(target: HTMLCanvasElement, p: Params, input: Source) {
  const [w, h] = outputSize(p, input),
    unit = Math.min(w, h);
  if (target.width !== w) target.width = w;
  if (target.height !== h) target.height = h;
  const c = target.getContext("2d", { willReadFrequently: true })!;
  c.clearRect(0, 0, w, h);
  const layout = template(p, !!input.image),
    raw = layout === "Raw",
    social = isPost(layout);
  const gradient = c.createLinearGradient(0, 0, w, h),
    stops = raw ? papers.Transparent : papers[p.paper];
  stops.forEach((color, i) =>
    gradient.addColorStop(i / Math.max(1, stops.length - 1), color),
  );
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  const pad = raw ? 0 : (unit * clamp(+p.padding, 0, 35)) / 100,
    r = raw ? 0 : (unit * clamp(+p.radius, 0, 20)) / 100;
  let area = { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad };
  let travelX = 0,
    travelY = 0;
  if (social) {
    const body = input.code ?? (p.message || (input.image ? "" : postExample));
    check(body.length <= 500, "Use up to 500 characters for the post.");
    c.font = '450 17px "Inter Variable", Arial, sans-serif';
    const lines = body ? wrap(c, body, layout === "YouTube" ? 370 : 500) : [];
    check(lines.length <= 14, "Shorten this post to 14 lines.");
    area = socialCard(
      c,
      p,
      layout,
      area,
      input.image && cropBox(p, input.image),
      lines,
      r,
    );
  }
  if (isDevice(layout)) area = device(c, area, layout, p.shadow === "On");
  if (input.image) {
    const bar = layout === "Code" ? Math.min(area.w * 0.074, area.h * 0.14) : 0;
    const img = input.image,
      src = cropBox(p, img);
    const scale =
      ((p.fit === "Fill" ? Math.max : Math.min)(
        area.w / src.w,
        (area.h - bar) / src.h,
      ) *
        clamp(+p.zoom, 100, 500)) /
      100;
    const dw = src.w * scale,
      dh = src.h * scale;
    const box = {
      x: area.x + (area.w - Math.min(area.w, dw)) / 2,
      y: area.y + bar + (area.h - bar - Math.min(area.h - bar, dh)) / 2,
      w: Math.min(area.w, dw),
      h: Math.min(area.h - bar, dh),
    };
    travelX = Math.max(0, dw - box.w);
    travelY = Math.max(0, dh - box.h);
    c.save();
    const outer = { ...box, y: box.y - bar, h: box.h + bar };
    const radius = isDevice(layout)
      ? layout === "Phone"
        ? area.w * 0.115
        : 0
      : social
        ? ["X", "YouTube"].includes(layout)
          ? Math.min(box.w * 0.045, r)
          : 0
        : r;
    if (bar || (!raw && !social && !isDevice(layout) && p.shadow === "On"))
      plate(
        c,
        outer,
        radius,
        p.shadow === "On",
        p.theme === "Dark" ? "#1d1d27" : "#fff",
      );
    rect(c, outer, radius);
    c.clip();
    if (bar) windowBar(c, p, outer, Math.min(bar, box.w * 0.25));
    c.imageSmoothingQuality = "high";
    c.drawImage(
      img,
      src.x + (travelX * clamp(+p.panX)) / 100 / scale,
      src.y + (travelY * clamp(+p.panY)) / 100 / scale,
      box.w / scale,
      box.h / scale,
      box.x,
      box.y,
      box.w,
      box.h,
    );
    c.restore();
  } else if (!social && !raw && p.mode !== "Blank") {
    textCard(
      c,
      p,
      input.code ?? (p.data || (p.mode === "Code" ? codeExample : postExample)),
      area,
      r,
    );
  }
  const stack = layers(p);
  // Cover source pixels before sampling a magnifier and again above all annotations.
  const ordered = [
    ...stack.filter((l) => l.type === "Redact"),
    ...stack.filter((l) => l.type !== "Redact"),
    ...stack.filter((l) => l.type === "Redact"),
  ];
  const boxes: Box[] = [];
  for (const l of ordered) {
    c.save();
    const b = annotate(c, l, w, h);
    c.restore();
    boxes[stack.indexOf(l)] = b;
  }
  return { boxes, travelX, travelY };
}
export async function renderScreenshot(files: File[], p: Params) {
  check(files.length <= 1, "Choose one screenshot or text file at a time.");
  const input = await source(files[0]);
  check(
    template(p, !!input.image) !== "Raw" || input.image,
    "Add a screenshot for the Raw template.",
  );
  const c = canvas(...outputSize(p, input));
  await document.fonts.ready;
  paint(c.canvas, p, input);
  return [new File([await encode(c)], "screenshot.png", { type: "image/png" })];
}
