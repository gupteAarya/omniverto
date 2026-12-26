import { PanelsTopLeft } from "lucide-react";
import type { Specialty } from "../suite-catalog";
import type { Params } from "../tools";

export const templates = [
  "Raw",
  "Frame",
  "Code",
  "Instagram",
  "X",
  "Facebook",
  "YouTube",
] as const;
export const devices = [
  "Phone",
  "Laptop",
  "Desktop",
  "Browser",
  "Print",
] as const;
export type Template = (typeof templates)[number] | (typeof devices)[number];
export function isDevice(t: Template) {
  return devices.some((name) => t === name);
}
export function template(p: Params, hasImage: boolean): Template {
  return p.layout === "Auto"
    ? hasImage
      ? "Raw"
      : p.mode === "Code"
        ? "Code"
        : "Frame"
    : (p.layout as Template);
}
export function isPost(t: Template) {
  return ["Instagram", "X", "Facebook", "YouTube"].includes(t);
}
export const defaultSize: Partial<Record<Template, string>> = {
  Phone: "Instagram portrait",
  Print: "Instagram portrait",
  Instagram: "Instagram portrait",
  X: "X / Twitter post",
  Facebook: "Facebook post",
  YouTube: "YouTube thumbnail",
};
export const formats: Record<string, [number, number]> = {
  Landscape: [1600, 1000],
  "Square post": [1080, 1080],
  "X / Twitter post": [1600, 900],
  "Instagram portrait": [1080, 1350],
  "Instagram story / Reel": [1080, 1920],
  "Facebook post": [1200, 630],
  "Facebook cover": [1640, 624],
  "YouTube thumbnail": [1280, 720],
  "YouTube Short": [1080, 1920],
  Custom: [1600, 1000],
};
export const papers: Record<string, string[]> = {
  Dawn: ["#b1cbff", "#e3d9ff", "#ffa89b"],
  Lagoon: ["#95f6d8", "#66cef1", "#778aff"],
  Peach: ["#ffdf77", "#ff9584", "#e64983"],
  Lilac: ["#ffcde7", "#bda1fb", "#7479fd"],
  Ink: ["#373c51", "#111321"],
  White: ["#ffffff"],
  Yellow: ["#ffeb55"],
  Transparent: ["transparent"],
};
export const screenshot: Specialty = {
  id: "screenshot",
  label: "Screenshot maker",
  Icon: PanelsTopLeft,
  suite: "creator",
  group: "Design",
  art: "creator-frame",
  inputs: ["image", "svg", "text", "js", "css", "html", "json", "md", "xml"],
  output: "image",
  hint: "Frame screenshots, code or posts for Instagram, YouTube, X and Facebook. Crop, highlight and annotate.",
  fields: [
    ["layout", "Template", "Auto", ["Auto", ...templates, ...devices]],
    ["preset", "Canvas", "Automatic", ["Automatic", ...Object.keys(formats)]],
    ["author", "Display name", "Alex Morgan"],
    ["handle", "Username", "alexmorgan"],
    ["message", "Post caption", ""],
    ["stamp", "Time", "2h"],
    ["metrics", "Activity", ""],
    ["filename", "Window title", ""],
    ["width", "Width", "1600"],
    ["height", "Height", "1000"],
    ["paper", "Background", "Dawn", Object.keys(papers)],
    ["padding", "Padding", "9"],
    ["radius", "Corners", "3"],
    ["shadow", "Shadow", "On", ["On", "Off"]],
    ["fit", "Image fit", "Fit", ["Fit", "Fill"]],
    ["zoom", "Zoom", "100"],
    ["panX", "Pan across", "50"],
    ["panY", "Pan down", "50"],
    ["crop", "Source crop", "Full"],
    ["mode", "Content", "Code", ["Code", "Post", "Blank"]],
    ["theme", "Style", "Dark", ["Dark", "Light"]],
    ["data", "Content", ""],
    ["values", "Annotations", "[]"],
  ],
};
export const codeExample =
  "const tools = [crop, frame, share];\n\nfunction createPost(image) {\n  return tools.reduce(\n    (result, edit) => edit(result), image\n  );\n}";
export const postExample =
  "The best part of making something?\n\nSeeing someone else use it.";
export const faces = ["Bold", "Regular", "Serif", "Italic", "Mono"] as const;
export const colors = [
  "#161722",
  "#ffffff",
  "#ffeb55",
  "#ff455e",
  "#2563eb",
  "#0eab80",
];
export type Layer = {
  type:
    | "Caption"
    | "Arrow"
    | "Box"
    | "Redact"
    | "Mosaic"
    | "Number"
    | "Magnify"
    | "Pen";
  dashed?: boolean;
  points?: number[][];
  x: number;
  y: number;
  size: number;
  ink: string;
  x2: number;
  y2: number;
  text: string;
  face: (typeof faces)[number];
  highlight: boolean;
};
export function clamp(n: number, a = 0, b = 100) {
  return Math.min(b, Math.max(n, a));
}
export function layers(p: Params): Layer[] {
  const a = JSON.parse(p.values);
  if (
    !Array.isArray(a) ||
    a.length > 16 ||
    a.some(
      (l) =>
        !l ||
        ![
          "Caption",
          "Arrow",
          "Box",
          "Redact",
          "Mosaic",
          "Number",
          "Magnify",
          "Pen",
        ].includes(l.type) ||
        (l.type === "Pen" &&
          (!Array.isArray(l.points) ||
            l.points.length > 600 ||
            !l.points.every(
              (pair: unknown) =>
                Array.isArray(pair) &&
                pair.length === 2 &&
                pair.every(Number.isFinite),
            ))) ||
        ![l.x, l.y, l.x2, l.y2, l.size].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 100,
        ) ||
        typeof l.text !== "string" ||
        l.text.length > 360 ||
        !faces.includes(l.face) ||
        !colors.includes(l.ink),
    )
  )
    throw Error("Check your annotation settings.");
  return a;
}
export function dimensions(p: Params): [number, number] {
  if (p.preset === "Automatic")
    return formats[defaultSize[template(p, false)] ?? "Landscape"];
  if (p.preset !== "Custom") return formats[p.preset];
  const w = Number(p.width),
    h = Number(p.height);
  if (
    ![w, h].every((n) => Number.isInteger(n) && n >= 100 && n <= 4096) ||
    w * h > 12000000
  )
    throw Error("Choose 100–4096 px per side, up to 12 megapixels.");
  return [w, h];
}
