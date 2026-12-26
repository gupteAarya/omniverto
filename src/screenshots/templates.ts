import type { Params } from "../tools";
import type { Template } from "./model";
import { clamp } from "./model";
import type { Box } from "./render";

type Ctx = CanvasRenderingContext2D;
const icons = {
  heart: "M12 21 3.5 12.4A5.7 5.7 0 0 1 12 4.9a5.7 5.7 0 0 1 8.5 7.5Z",
  reply: "M21 11.5a9 9 0 0 1-9 9H4l2-2.5A9 9 0 1 1 21 11.5Z",
  send: "M3 4 22 2l-7 19-4-9L3 4Zm8 8L22 2",
  save: "M5 3h14v18l-7-5-7 5Z",
  repeat: "M2 8l4-4 4 4M6 4v12q0 3 3 3h4M14 16l4 4 4-4M18 20V8q0-3-3-3h-4",
  share: "M12 16V2M6 8l6-6 6 6M3 14v7h18v-7",
  like: "M2 10h4v11H2zM6 10l5-7q4-2 3 6h6q3 0 0 7l-2 5H6",
  stats: "M4 10v10M9 3v17M14 7v13M19 14v6",
};
function icon(
  c: Ctx,
  key: keyof typeof icons,
  x: number,
  y: number,
  size: number,
  ink: string,
) {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.strokeStyle = ink;
  c.lineWidth = 1.85;
  c.lineJoin = c.lineCap = "round";
  c.stroke(new Path2D(icons[key]));
  c.restore();
}
function dots(c: Ctx, x: number, y: number, ink: string, vertical = false) {
  c.fillStyle = ink;
  for (const i of [-7, 0, 7]) {
    c.beginPath();
    c.arc(x + (vertical ? 0 : i), y + (vertical ? i : 0), 1.85, 0, Math.PI * 2);
    c.fill();
  }
}
function label(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  max: number,
  size: number,
  weight: number,
  ink: string,
) {
  c.font = weight + " " + size + 'px "Inter Variable", Arial, sans-serif';
  c.textBaseline = "middle";
  c.fillStyle = ink;
  c.fillText(text, x, y, max);
}
export function traffic(c: Ctx, x: number, y: number, u: number) {
  ["#ff625b", "#ffbd44", "#27c840"].forEach((color, i) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x + i * 3.15 * u, y, u, 0, Math.PI * 2);
    c.fill();
  });
}
export function windowBar(c: Ctx, p: Params, area: Box, height: number) {
  traffic(c, area.x + height * 0.54, area.y + height / 2, height * 0.13);
  c.save();
  c.textAlign = "center";
  label(
    c,
    p.filename,
    area.x + area.w / 2,
    area.y + height / 2,
    area.w * 0.49,
    height * 0.34,
    550,
    p.theme === "Dark" ? "#e2e4ec" : "#404354",
  );
  c.restore();
}
// Lay out the post in CSS-like units, then scale the entire card uniformly.
// Return the media slot in output pixels so the same pan/crop code works in all templates.
export function socialCard(
  c: Ctx,
  p: Params,
  t: Template,
  area: Box,
  src: Box | undefined,
  body: string[],
  radius: number,
): Box {
  const ig = t === "Instagram",
    x = t === "X",
    yt = t === "YouTube";
  const dark = p.theme === "Dark";
  const ink = dark ? "#f5f5f5" : "#101114",
    dim = dark ? "#b4bac4" : "#58636f";
  const paper = dark ? (x ? "#000" : "#191a1d") : "#fff";
  const author = p.author.trim(),
    handle = p.handle.trim().replace(/^@/, "");
  const caption = body.length ? body.length * 23 + 10 : 0;
  const inset = x ? 18 : yt ? 12 : 0;
  const width = 540 - 2 * inset;
  const top = yt ? 12 : ig ? 62 : 68 + caption;
  const media = src
    ? clamp((width * src.h) / src.w, 196, yt ? 290 : ig ? 675 : 420)
    : 0;
  const footer = yt
    ? 80 + Math.max(0, caption - 33)
    : ig
      ? 64 + caption + (p.metrics ? 25 : 0)
      : x
        ? 61 + (p.metrics ? 32 : 0)
        : 58 + (p.metrics ? 32 : 0);
  const total = top + media + footer;
  const scale = Math.min(area.w / 540, area.h / total);
  const left = area.x + (area.w - 540 * scale) / 2,
    y = area.y + (area.h - total * scale) / 2;
  c.save();
  c.translate(left, y);
  c.scale(scale, scale);
  c.beginPath();
  c.roundRect(0, 0, 540, total, Math.min(35, radius / scale));
  c.fillStyle = paper;
  if (p.shadow === "On") {
    c.shadowColor = "#1416253d";
    c.shadowBlur = 23 * scale;
    c.shadowOffsetY = 9 * scale;
  }
  c.fill();
  c.shadowColor = "transparent";
  c.clip();
  const after = top + media;
  const center = yt ? after + 35 : ig ? 31 : 33;
  const avatar = c.createLinearGradient(14, center - 21, 57, center + 21);
  avatar.addColorStop(0, ig ? "#fe9640" : "#58c2f2");
  avatar.addColorStop(1, ig ? "#df1873" : "#744dee");
  c.fillStyle = avatar;
  c.beginPath();
  c.arc(36, center, ig ? 18 : 21, 0, Math.PI * 2);
  c.fill();
  if (ig) {
    c.strokeStyle = avatar;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(36, center, 21.5, 0, Math.PI * 2);
    c.stroke();
  }
  c.textAlign = "center";
  label(
    c,
    (author || handle)
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => Array.from(s)[0])
      .join("")
      .toUpperCase(),
    36,
    center + 1,
    30,
    14,
    750,
    "white",
  );
  c.textAlign = "left";
  dots(c, 511, yt ? after + 31 : center, ink, yt);
  if (ig) {
    label(c, handle || author, 70, center, 330, 17, 700, ink);
    label(
      c,
      p.stamp,
      Math.min(415, 79 + c.measureText(handle || author).width),
      center,
      68,
      15,
      450,
      dim,
    );
  } else if (!yt) {
    label(c, author, 69, 23, 390, 18, 700, ink);
    label(
      c,
      x
        ? [handle ? "@" + handle : "", p.stamp].filter(Boolean).join(" · ")
        : p.stamp,
      69,
      45,
      399,
      15,
      450,
      dim,
    );
  }
  if (yt) {
    if (!body.length) label(c, author, 70, after + 27, 415, 19, 700, ink);
    label(
      c,
      [body.length ? author : "", p.metrics, p.stamp]
        .filter(Boolean)
        .join(" · "),
      70,
      total - 24,
      424,
      15,
      450,
      dim,
    );
  } else if (ig) {
    (["heart", "reply", "send", "save"] as const).forEach((key, i) =>
      icon(c, key, i === 3 ? 496 : 16 + i * 40, after + 15, 26, ink),
    );
    if (p.metrics) label(c, p.metrics, 18, after + 60, 500, 16, 670, ink);
  } else {
    if (p.metrics) label(c, p.metrics, 18, after + 21, 500, 15, 500, dim);
    c.fillStyle = dark ? "#ffffff28" : "#15162220";
    c.fillRect(16, total - 53, 508, 1);
    if (x)
      (["reply", "repeat", "heart", "stats", "save", "share"] as const).forEach(
        (key, i) =>
          icon(c, key, [20, 128, 234, 343, 455, 495][i], total - 37, 21, dim),
      );
    else
      (["like", "reply", "share"] as const).forEach((key, i) => {
        icon(c, key, 45 + i * 168, total - 38, 22, dim);
        label(
          c,
          ["Like", "Comment", "Share"][i],
          75 + i * 168,
          total - 26,
          110,
          16,
          610,
          dim,
        );
      });
  }
  body.forEach((line, i) =>
    label(
      c,
      line,
      yt ? 70 : 18,
      (ig ? after + 62 + (p.metrics ? 25 : 0) : yt ? after + 27 : 79) + 23 * i,
      yt ? 413 : 504,
      yt ? 18 : 17,
      yt ? 680 : 430,
      ink,
    ),
  );
  c.restore();
  return {
    x: left + inset * scale,
    y: y + top * scale,
    w: width * scale,
    h: media * scale,
  };
}

// The screen opening is returned in canvas pixels for the shared crop controls.
export function device(c: Ctx, area: Box, t: Template, shadow: boolean): Box {
  const phone = t === "Phone",
    print = t === "Print",
    desktop = t === "Desktop",
    laptop = t === "Laptop",
    browser = t === "Browser";
  const w = phone ? 360 : print ? 480 : 800,
    h = phone ? 740 : print ? 640 : browser ? 500 : 480;
  const foot = desktop ? 88 : laptop ? 26 : 0,
    scale = Math.min(area.w / (w + (laptop ? 100 : 0)), area.h / (h + foot));
  const x = area.x + (area.w - scale * w) / 2,
    y = area.y + (area.h - scale * (h + foot)) / 2;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const shape = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string | CanvasGradient,
  ) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const metal = c.createLinearGradient(0, 0, w, h);
  ["#737b90", "#f4f6fd", "#afb4c6", "#e8e9ed", "#606574"].forEach((s, i) =>
    metal.addColorStop(i / 4, s),
  );
  if (shadow) {
    c.shadowColor = "#13162955";
    c.shadowBlur = scale * 28;
    c.shadowOffsetY = scale * 15;
  }
  const r = phone ? 51 : print ? 2 : 18;
  shape(0, 0, w, h, r, print ? "#fff" : browser ? "#f4f5f7" : metal);
  c.shadowColor = "transparent";
  if (desktop) {
    shape(350, h - 3, 100, 81, 4, metal);
    shape(304, h + 73, 192, 11, 5, metal);
    shape(5, 5, w - 10, h - 47, 13, "#10121a");
  }
  if (laptop) {
    shape(4, 4, w - 8, h, 14, "#121318");
    shape(-50, h - 3, w + 100, 24, 12, metal);
    shape(319, h - 3, 162, 9, 4, "#818490");
  }
  if (phone) shape(4, 4, w - 8, h - 8, 47, "#090a10");
  if (browser) {
    traffic(c, 26, 23, 6);
    shape(158, 9, 482, 28, 11, "#e2e4ed");
    c.textAlign = "center";
    label(c, "●", 399, 23, 10, 9, 700, "#9095a7");
  }
  const inset = print ? 29 : browser ? 0 : phone ? 12 : 16;
  const top = browser ? 46 : inset;
  const a = w - inset * 2,
    b = h - top - (print ? 78 : desktop ? 55 : inset);
  shape(inset, top, a, b, phone ? 40 : 0, print ? "#f5f4f2" : "#171821");
  c.restore();
  return {
    x: x + inset * scale,
    y: y + top * scale,
    w: a * scale,
    h: b * scale,
  };
}
