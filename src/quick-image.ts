import { detect } from "./engine";
import {
  check,
  decodeSvg,
  num,
  resizeDimensions,
  validCanvasSize,
} from "./image";
import { type Params, type Step } from "./tools";
import { fileKind } from "./workflow";

export function isQuickImage(id: string, files: File[]) {
  return (
    ["convert", "compress", "resize"].includes(id) &&
    files.length > 0 &&
    files.every((f) => ["image", "svg"].includes(fileKind(f)))
  );
}

export const imageFormatLabel = (format: string) =>
  format === "webp" ? "WebP" : format.toUpperCase();
export const jpgBackgroundNote = "Transparent areas become white in JPG.";

export function sizeTarget(p: Params) {
  return +p.minKB > 0 ? p.minKB + "–" + p.maxKB + " KB" : "≤" + p.maxKB + " KB";
}
export function resizeTarget(p: Params) {
  return +p.width && +p.height
    ? p.width + " × " + p.height + " px"
    : +p.width
      ? p.width + " px wide"
      : p.height + " px tall";
}

export function quickImageAction(item: Step, count: number) {
  const { id, p } = item;
  const zip = count > 1 ? " (ZIP)" : "";
  if (id === "convert") {
    const title =
      "Download " + imageFormatLabel(p.format) + (count > 1 ? "s" : "") + zip;
    return { title, detail: "", displayDetail: "", label: title };
  }
  const title = id === "compress" ? "Compress" : "Resize PNG";
  const target =
    (id === "compress" ? sizeTarget(p) : resizeTarget(p)) +
    (count > 1 ? " each" : "");
  const format =
    id === "resize"
      ? "PNG"
      : imageFormatLabel(p.format) +
        (p.skip === "Keep originals" ? " / original" : "");
  return {
    title,
    detail: target + " · " + format + zip,
    displayDetail: target + (id === "compress" ? " · " + format : "") + zip,
    label: title + " and download " + target + " · " + format + zip,
  };
}
export function quickImageNotes(item: Step) {
  const { id, p } = item;
  return [
    ...((id === "convert" || id === "compress") && p.format === "jpg"
      ? [jpgBackgroundNote]
      : []),
    ...(id === "compress"
      ? [
          "Compression may reduce dimensions.",
          ...(p.skip === "Keep originals"
            ? ["Files within range keep their original format."]
            : []),
        ]
      : []),
    ...(id === "resize" && p.fit !== "Stretch"
      ? ["Fitted resize may fill transparent areas with white."]
      : []),
    ...(id === "resize" && +p.width && +p.height && p.fit === "Cover"
      ? ["Cover may crop the edges."]
      : []),
    ...(id === "resize" && +p.width && +p.height && p.fit === "Contain"
      ? ["Contain may add white margins."]
      : []),
  ];
}
export function quickHomeNotes(items: Step[]) {
  const notes = [...new Set(items.flatMap(quickImageNotes))];
  const fitted = "Fitted resize may fill transparent areas with white.";
  if (notes.includes(jpgBackgroundNote) && notes.includes(fitted)) {
    return [
      "JPG and fitted resize fill transparency with white.",
      ...notes.filter((note) => note !== fitted && note !== jpgBackgroundNote),
    ];
  }
  return notes;
}
export function quickImageIssue(item: Step) {
  try {
    if (item.id === "compress") {
      const max = num(item.p.maxKB, 1, 100000);
      const min = num(item.p.minKB, 0, 100000);
      check(min <= max, "Minimum exceeds maximum.");
    } else if (item.id === "resize") {
      const w = num(item.p.width),
        h = num(item.p.height);
      check(w || h, "Specify at least one dimension.");
      if (w && h)
        check(
          validCanvasSize(w, h),
          "Requested resize exceeds the 24 MP or 16,384 px per-side limit.",
        );
    }
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

export type QuickAdjustment = { label: string; patch: Params };
export class QuickResizeLimit extends Error {
  constructor(public adjustment: QuickAdjustment) {
    super("Requested resize exceeds the 24 MP or 16,384 px per-side limit.");
  }
}
function resizeAdjustment(
  p: Params,
  sizes: { width: number; height: number }[],
): QuickAdjustment {
  const factor = Math.min(
    ...sizes.map(({ width, height }) =>
      Math.min(
        16384 / width,
        16384 / height,
        Math.sqrt(24000000 / (width * height)),
      ),
    ),
  );
  // Leave room for rounding the proportional dimension to a whole pixel.
  const shrink = (value: string) =>
    String(+value ? Math.max(1, Math.floor(+value * factor * 0.98)) : 0);
  const patch = { width: shrink(p.width), height: shrink(p.height) };
  return { label: "Try " + resizeTarget(patch), patch };
}
export function quickImageAdjustment(
  item: Step,
  error: unknown,
): QuickAdjustment | undefined {
  if (error instanceof QuickResizeLimit) return error.adjustment;
  const message = error instanceof Error ? error.message : String(error);
  const { id, p } = item;
  if (
    id === "compress" &&
    message.includes("Cannot meet the requested size range")
  ) {
    if (+p.minKB > 0)
      return { label: "Remove the minimum size", patch: { minKB: "0" } };
    const max = Math.min(100000, Math.max(+p.maxKB + 1, +p.maxKB * 2));
    if (max > +p.maxKB)
      return {
        label: "Try " + max + " KB maximum",
        patch: { maxKB: String(max) },
      };
  }
  if (
    id === "resize" &&
    message.includes("Requested resize exceeds") &&
    +p.width &&
    +p.height
  )
    return resizeAdjustment(p, [{ width: +p.width, height: +p.height }]);
}

async function dimensions(file: File) {
  if (fileKind(file) === "svg") {
    const img = await decodeSvg(file);
    return { width: img.naturalWidth, height: img.naturalHeight };
  }
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}
export async function checkQuickImageInputs(files: File[], item: Step) {
  check(
    files.length <= 200 &&
      files.reduce((sum, f) => sum + f.size, 0) <= 100000000,
    "Limit batches to 100 MB and 200 files.",
  );
  const issue = quickImageIssue(item);
  if (issue) throw Error(issue);
  const expected: { width: number; height: number }[] = [];
  for (const file of files) {
    check(
      (await detect(file)) !== "pdf",
      "Select an image. PDFs require their own tool.",
    );
    if (item.id === "resize") {
      const source = await dimensions(file);
      check(
        validCanvasSize(source.width, source.height),
        "Source image exceeds the 24 MP or 16,384 px per-side limit.",
      );
      expected.push(resizeDimensions(source.width, source.height, item.p));
    }
  }
  if (
    item.id === "resize" &&
    expected.some((s) => !validCanvasSize(s.width, s.height))
  )
    throw new QuickResizeLimit(resizeAdjustment(item.p, expected));
  return expected;
}

const kb = (bytes: number) =>
  (bytes / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 }) + " KB";
export async function verifyQuickImage(
  inputs: File[],
  outputs: File[],
  item: Step,
  expected: { width: number; height: number }[],
) {
  check(
    inputs.length === outputs.length,
    "The image output count did not match the inputs.",
  );
  if (item.id === "compress") {
    const min = +item.p.minKB * 1000,
      max = +item.p.maxKB * 1000;
    check(
      outputs.every((f) => f.size >= min && f.size <= max),
      "Output did not meet the requested size range. Adjust the size limits.",
    );
    const largest = Math.max(...outputs.map((f) => f.size));
    return outputs.length === 1
      ? "Downloaded · " + kb(largest) + " · target met"
      : "Downloaded " +
          outputs.length +
          " images · largest " +
          kb(largest) +
          " · target met";
  }
  if (item.id === "resize") {
    const sizes: { width: number; height: number }[] = [];
    for (const [index, output] of outputs.entries()) {
      const target = expected[index];
      const actual = await dimensions(output);
      check(
        actual.width === target.width && actual.height === target.height,
        "Output dimensions did not match the requested resize. Try adjusting the dimensions.",
      );
      sizes.push(actual);
    }
    const range = (key: "width" | "height") => {
      const values = sizes.map((s) => s[key]);
      const lo = Math.min(...values),
        hi = Math.max(...values);
      return lo === hi ? String(lo) : lo + "–" + hi;
    };
    return (
      (outputs.length === 1
        ? "Downloaded"
        : "Downloaded " + outputs.length + " images") +
      " · " +
      range("width") +
      " × " +
      range("height") +
      " px · verified"
    );
  }
}
