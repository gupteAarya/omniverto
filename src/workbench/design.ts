import {
  collection,
  field as f,
  number,
  count,
  check,
  lines,
  pretty,
} from "./core";
import { colour, contrast } from "../extension/utilities";
const { tools, add } = collection("Design", "design", "text", "#3867D6");
export default tools;
const palette = "#3867D6\n#FFEB55\n#212439";
const color = (s: string) => {
  const h = s.trim();
  check(
    /^#[\da-f]{6}$/i.test(h),
    "Enter a six-digit hex colour, like #3867D6.",
  );
  return h.toUpperCase();
};
const rgb = (s: string) =>
  [1, 3, 5].map((i) => parseInt(color(s).slice(i, i + 2), 16));
const hex = (a: number[]) =>
  "#" +
  a
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
function mix(a: string, b: string, t: number) {
  const end = rgb(b);
  return hex(rgb(a).map((v, i) => v * (1 - t) + end[i] * t));
}
const colors = (s: string) => {
  const a = lines(s).filter((x) => x.trim());
  check(a.length <= 128, "Use at most 128 colours.");
  return a.map(color);
};
add(
  "hexFormats",
  "HEX to RGB and HSL",
  "Get CSS colour values from a hex code.",
  (s) => colour(color(s)),
);
add(
  "rgbHex",
  "RGB to HEX",
  "Encode three RGB channels as a hex colour.",
  (s) => {
    const a = s
      .trim()
      .split(/[\s,]+/)
      .map((x) => count(x, 255, 0));
    check(a.length === 3, "Enter three RGB channels.");
    return hex(a);
  },
  [],
  "text",
  "56,103,214",
);
add(
  "contrastRatio",
  "Colour contrast checker",
  "Check normal text contrast against a background.",
  (s, p) => contrast(color(s), color(p.background)),
  [f("background", "Background HEX", "#FFFFFF")],
);
add(
  "colorBlend",
  "Colour mixer",
  "Blend two hex colours in sRGB.",
  (s, p) => mix(s, p.other, number(p.ratio, 0, 100) / 100),
  [f("other", "Second colour", "#E74C3C"), f("ratio", "Second colour (%)", 50)],
);
add(
  "tintScale",
  "Tints and shades",
  "Generate an evenly spaced tonal scale.",
  (s, p) => {
    const n = count(p.steps, 30);
    return Array.from({ length: 2 * n + 1 }, (_, i) =>
      mix(s, i > n ? "#FFFFFF" : "#000000", Math.abs(i - n) / n),
    ).join("\n");
  },
  [f("steps", "Steps per side", 4)],
);
add(
  "colourHarmony",
  "Colour harmonies",
  "Rotate a colour around the HSL wheel.",
  (s, p) => {
    const [h, sat, l] = colour(color(s))
      .split("\n")[2]
      .match(/\d+/g)!
      .map(Number);
    return (
      {
        Complementary: [0, 180],
        Triadic: [0, 120, 240],
        Analogous: [330, 0, 30],
      } as Record<string, number[]>
    )[p.style]
      .map((a) => "hsl(" + ((h + a) % 360) + ", " + sat + "%, " + l + "%)")
      .join("\n");
  },
  [f("style", "Harmony", "Complementary", "Triadic", "Analogous")],
);
add(
  "swatchSheet",
  "Palette swatch sheet",
  "Create a labelled SVG from a list of hex colours.",
  (s) => {
    const a = colors(s);
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="' +
      a.length * 60 +
      '">' +
      a
        .map(
          (v, i) =>
            '<g transform="translate(0 ' +
            i * 60 +
            ')"><rect width="460" height="60" fill="' +
            v +
            '"/><text font-family="sans-serif" font-size="21" x="20" y="38" fill="' +
            (parseFloat(contrast(v, "#FFFFFF")) > 4.5 ? "white" : "black") +
            '">' +
            v +
            "</text></g>",
        )
        .join("") +
      "</svg>"
    );
  },
  [],
  "svg",
  palette,
);
add(
  "cssPalette",
  "CSS palette generator",
  "Name palette colours as numbered custom properties.",
  (s) =>
    ":root {\n" +
    colors(s)
      .map((x, i) => "  --colour-" + (i + 1) + ": " + x + ";")
      .join("\n") +
    "\n}",
  [],
  "css",
  palette,
);
add(
  "contrastGrid",
  "Palette contrast matrix",
  "Compare every pair of colours as a CSV table.",
  (s) => {
    const a = colors(s);
    return [
      "," + a.join(","),
      ...a.map((x) =>
        [x, ...a.map((y) => parseFloat(contrast(x, y)))].join(","),
      ),
    ].join("\n");
  },
  [],
  "csv",
  palette,
);
add(
  "gradientCss",
  "CSS gradient maker",
  "Build a linear gradient from hex stops.",
  (s, p) => {
    const a = colors(s);
    check(a.length > 1, "Use at least two colours.");
    return (
      "background: linear-gradient(" +
      number(p.angle, -360, 360) +
      "deg, " +
      a.join(", ") +
      ");"
    );
  },
  [f("angle", "Angle in degrees", 120)],
  "css",
  palette,
);
add(
  "opacityHex",
  "HEX alpha calculator",
  "Add an opacity channel to a hex colour.",
  (s, p) => color(s) + hex([(255 * number(p.alpha, 0, 100)) / 100]).slice(1),
  [f("alpha", "Opacity (%)", 65)],
);
add(
  "printPixels",
  "Print dimensions to pixels",
  "Convert physical width and height to pixel dimensions.",
  (s, p) => {
    const a = s
      .trim()
      .split(/[ ,x×]+/)
      .map((x) => number(x, 0.01, 10000));
    check(a.length === 2, "Enter width × height.");
    return (
      a
        .map((v) =>
          Math.round((v * count(p.dpi, 9600)) / (p.unit === "mm" ? 25.4 : 1)),
        )
        .join(" × ") + " px"
    );
  },
  [f("unit", "Paper units", "mm", "in"), f("dpi", "Pixels per inch", 300)],
  "text",
  "210 × 297",
);
add(
  "aspectFit",
  "Aspect ratio calculator",
  "Find the missing dimension while preserving a ratio.",
  (s, p) => {
    const [w, h, ...rest] = s.split(/[:x×]/).map((x) => number(x, 0.01, 1e6));
    check(h && !rest.length, "Enter a ratio such as 16:9.");
    const size = count(p.size, 1000000);
    return p.side === "Width"
      ? size + " × " + Math.round((size * h) / w)
      : Math.round((size * w) / h) + " × " + size;
  },
  [f("side", "Known side", "Width", "Height"), f("size", "Pixels", 1280)],
  "text",
  "16:9",
);
add(
  "typeScale",
  "Typography scale",
  "Generate modular font sizes as CSS variables.",
  (s, p) =>
    Array.from(
      { length: count(p.steps, 12) },
      (_, i) =>
        "--size-" +
        i +
        ": " +
        (number(s, 1, 500) * number(p.ratio, 1, 2) ** i).toFixed(2) +
        "px;",
    ).join("\n"),
  [f("ratio", "Scale ratio", 1.25), f("steps", "Levels", 6)],
  "css",
  "16",
);
add(
  "gridLayout",
  "Layout grid calculator",
  "Calculate column width and horizontal guides.",
  (s, p) => {
    const width = number(s, 1, 100000),
      n = count(p.columns, 100),
      gap = number(p.gutter, 0, 1000),
      margin = number(p.margin, 0, 1000),
      w = (width - 2 * margin - (n - 1) * gap) / n;
    check(w > 0, "Reduce margins or gutters.");
    return pretty({
      columnWidth: w,
      starts: Array.from({ length: n }, (_, i) => margin + i * (w + gap)),
    });
  },
  [
    f("columns", "Columns", 12),
    f("margin", "Side margin", 40),
    f("gutter", "Gutter", 16),
  ],
  "json",
  "1440",
);
add(
  "responsiveType",
  "Fluid type calculator",
  "Generate CSS clamp for two viewport and font sizes.",
  (s) => {
    const [a, b, c, d, ...rest] = s
      .trim()
      .split(/[,\s]+/)
      .map((x) => number(x, 1, 100000));
    check(
      c > a && d > b && !rest.length,
      "Enter small width, small size, large width and large size.",
    );
    const m = (d - b) / (c - a);
    return (
      "font-size: clamp(" +
      b +
      "px, " +
      (b - m * a).toFixed(4) +
      "px + " +
      (100 * m).toFixed(4) +
      "vw, " +
      d +
      "px);"
    );
  },
  [],
  "css",
  "375 16 1440 24",
);
add(
  "screenDensity",
  "Screen pixel density",
  "Calculate pixels per inch from screen dimensions.",
  (s, p) => {
    const a = s
      .trim()
      .split(/[ ,x×]+/)
      .map((x) => count(x, 100000));
    check(a.length === 2, "Enter pixel width and height.");
    return (
      (Math.hypot(...a) / number(p.diagonal, 0.1, 500)).toFixed(1) + " PPI"
    );
  },
  [f("diagonal", "Diagonal in inches", 13.3)],
  "text",
  "2560 × 1600",
);
