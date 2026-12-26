import { branches } from "./extras/versions";
import { spec, step, type Step } from "./tools";

// Persist only known settings. Everything else starts from the registry default,
// including text, passwords, page/file selections and coordinates.
const numbers = new Set(
  (
    "width height maxKB minKB quality degrees scale fps speed volume threshold tolerance dpi amount padding opacity brightness contrast saturation sharpness " +
    "angle bass border colours cols copies count db delay detail exposure fadeIn fadeOut gap levels loops lufs mid overlap pitch precision rate rows seconds shift size stroke times treble"
  ).split(" "),
);
const regions = new Set(["crop", "pdfCrop", "vCrop", "gCrop", "redact"]);

export function canReuse(item: Step, key: string) {
  const { id, p } = item;
  const value = p[key];
  if (regions.has(id) || typeof value !== "string" || value.length > 100)
    return false;
  const options = spec(id).fields.find((field) => field[0] === key)?.[3];
  if (options) return key !== "position" && options.includes(value);
  if (numbers.has(key) || (key === "start" && id === "numbers"))
    return /^-?\d+(?:\.\d+)?$/.test(value);
  if (key === "colour") return /^#[\da-f]{6}$/i.test(value);
  return key === "widths" && /^\d+(,\d+)*$/.test(value);
}

export function reusableStep(item: Step) {
  const safe = step(item.id);
  for (const key of Object.keys(safe.p))
    if (canReuse(item, key)) safe.p[key] = item.p[key];
  if (item.id === "versions") {
    try {
      safe.p.values = JSON.stringify(
        branches(item.p).map((b, i) => ({
          label: "Version " + (i + 1),
          steps: b.steps.map(reusableStep),
        })),
      );
    } catch {
      /* Discard invalid saved output plans. */
    }
  }
  if (item.id === "silence") safe.p.mode = "Report";
  return safe;
}

export function freshChoice(id: string): string | undefined {
  if (regions.has(id))
    return id === "redact"
      ? "Choose the area to redact."
      : "Choose a new crop area.";
  if (["trim", "aTrim"].includes(id)) return "Choose the part to keep.";
  if (["watermark", "pdfMark", "vMark", "gText", "youtube"].includes(id))
    return "Enter the text and choose its position.";
  if (["examPhoto", "examSign", "passport", "social", "avatar"].includes(id))
    return "Check the framing on this image.";
  switch (id) {
    case "versions":
      return "Review the versions and output names.";
    case "mosaic":
      return "Choose the areas to cover on this image.";
    case "zipExplorer":
      return "Choose the files to extract.";
    case "silence":
      return "Listen to the pauses before trimming.";
    case "pdfKeyword":
      return "Enter a keyword or phrase.";
    case "meme":
      return "Enter the captions for this image.";
    case "sign":
      return "Enter a new signature and choose its position.";
    case "fill":
      return "Check the fields on this form.";
    case "perspective":
      return "Set the corners for this page.";
    case "sample":
      return "Pick a point on this image.";
    case "videoThumb":
      return "Choose a frame for this video.";
    case "subEdit":
      return "Review the subtitles in this file.";
    case "gEdit":
      return "Choose the frames to keep.";
    case "organise":
    case "pdfEdit":
    case "split":
      return "Check the pages in this PDF.";
  }
}

export function planName(steps: Step[]) {
  return steps.map(({ id }) => spec(id).label).join(" → ");
}
