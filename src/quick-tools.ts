import { generates } from "./suite-catalog";
import { spec, step, type Step } from "./tools";
import { extensionKind, fileKind, supportsInput } from "./workflow";

type RecentRun = { kind: string; ids: string[]; presets: Map<string, Step> };

// Never keep user text, credentials or file-specific content in a shortcut.
const numericSettings = new Set([
  "width",
  "height",
  "leftPct",
  "topPct",
  "maxKB",
  "minKB",
  "quality",
  "degrees",
  "scale",
  "fps",
  "speed",
  "volume",
  "threshold",
  "tolerance",
  "dpi",
  "amount",
  "padding",
  "start",
  "end",
  "x",
  "y",
  "opacity",
  "brightness",
  "contrast",
  "saturation",
  "sharpness",
]);
function reusable(item: Step) {
  const fields = spec(item.id).fields;
  return (
    fields.length > 0 &&
    fields.every(([key, , , options]) =>
      options
        ? options.includes(item.p[key])
        : numericSettings.has(key) && /^-?\d+(?:\.\d+)?$/.test(item.p[key]),
    )
  );
}

export function quickPreset(
  id: string,
  files: File[],
  history: RecentOutput[],
) {
  const kind = selectionKind(files);
  const previous = history
    .find(({ run }) => run.kind === kind && run.presets.has(id))
    ?.run.presets.get(id);
  const item = step(id, previous?.p);
  const needsSetup =
    [
      "sign",
      "redact",
      "crop",
      "pdfCrop",
      "vCrop",
      "gCrop",
      "trim",
      "aTrim",
      "fill",
      "pdfEdit",
      "protect",
      "unlock",
      "secureZip",
      "watermark",
      "pdfMark",
      "vMark",
      "gText",
      "perspective",
      "subEdit",
    ].includes(id) || spec(id).fields.some(([key]) => !item.p[key]?.trim());
  return { item, previous: !!previous, needsSetup };
}
export type RecentOutput = { file: File; run: RecentRun };

function selectionKind(
  files: File[],
  kinds = new Set(files.map((file) => extensionKind(file) ?? fileKind(file))),
) {
  if (files.length === 2 && kinds.has("video")) {
    if (kinds.has("audio")) return "video+audio";
    if (kinds.has("srt")) return "video+srt";
  }
  return kinds.size === 1 ? [...kinds][0] : "mixed";
}

export function recentOutputs(
  inputs: File[],
  steps: Step[],
  outputs: File[],
): RecentOutput[] {
  // All files from one batch share one vote, even after Recents trims the list.
  const run = {
    kind: selectionKind(inputs),
    ids: [...new Set(steps.map((s) => s.id))],
    presets: new Map(
      steps.filter(reusable).map((s) => [s.id, step(s.id, s.p)]),
    ),
  };
  return outputs.map((file) => ({ file, run }));
}

const defaults: Record<string, string[]> = {
  image: ["convert", "compress", "resize"],
  pdf: ["pdfCompress", "split", "render"],
  "video+audio": ["vMix", "vReplace"],
  "video+srt": ["vSub"],
  video: ["vCompress", "trim", "vConvert"],
  audio: ["aConvert", "aTrim", "aCompress"],
  tiff: ["cmyk", "base64"],
  raw: ["rawPhoto"],
  hdr: ["hdr"],
  svg: ["svgOpt", "base64"],
  srt: ["subEdit"],
  css: ["minify"],
  js: ["minify"],
  gif: ["gCompress", "gResize", "gVideo"],
  docx: ["wordPDF"],
  xlsx: ["excelPDF", "excelCsv", "sheetViewer"],
  csv: ["csvExcel", "csvJson", "sheetViewer"],
  json: ["jsonCsv", "jsonFormat"],
  text: ["regex", "urlCodec", "timestamp"],
  md: ["mdPDF"],
  html: ["htmlPDF", "htmlImage"],
  pptx: ["slidesPDF"],
  zip: ["unzip", "archive"],
  tar: ["archive"],
};

const batchTools: Record<string, string> = {
  image: "pdf",
  pdf: "merge",
  video: "vMerge",
  audio: "aMerge",
};

function available(id: string, kind: string, count: number) {
  if (["vMix", "vReplace"].includes(id)) return kind === "video+audio";
  if (id === "vSub") return kind === "video+srt";
  if (generates(id) || !supportsInput(id, kind)) return false;
  if (["vMerge", "aMerge"].includes(id)) return count >= 2 && count <= 20;
  if (["compareImages", "pdfCompare", "docDiff"].includes(id))
    return count === 2;
  if (
    [
      "collage",
      "duplicates",
      "makeWebp",
      "makeApng",
      "stitch",
      "sprite",
    ].includes(id)
  )
    return count > 1;
  if (id === "gif") return count >= 2 && count <= 40;
  if (["combine", "merge"].includes(id)) return count >= 2;
  return true;
}

export function fileToolFilter(files: File[]) {
  const kinds = new Set(files.map(fileKind));
  const kind = selectionKind(files, kinds);
  return (id: string) => {
    if (!files.length) return true;
    if (["vMix", "vReplace", "vSub"].includes(id))
      return available(id, kind, files.length);
    for (const input of kinds)
      if (!available(id, input, files.length)) return false;
    return true;
  };
}

export function suiteCandidates(
  priority: string[],
  kind: string,
  count: number,
) {
  return priority.filter(
    (id) =>
      available(id, kind, count) &&
      ![
        "inspect",
        "zip",
        "rename",
        "fileInfo",
        "checksum",
        "duplicates",
        "typeDetect",
        "secureZip",
      ].includes(id),
  );
}
export function quickTools(
  files: File[],
  history: RecentOutput[],
  priority: string[] = [],
) {
  if (!files.length) return [];
  const kind = selectionKind(files);
  const uses = new Map<string, number>();
  // Recents is newest first, so equal counts favor the most recent run.
  for (const run of new Set(history.map((entry) => entry.run))) {
    if (run.kind !== kind) continue;
    for (const id of run.ids) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const preferred = [...uses.keys()].sort(
    (a, b) => uses.get(b)! - uses.get(a)!,
  );
  const batch = files.length > 1 && batchTools[kind];
  const candidates = new Set([
    ...preferred,
    ...suiteCandidates(priority, kind, files.length),
    ...(batch ? [batch] : []),
    ...(defaults[kind] ?? []),
    "zip",
    "rename",
    "inspect",
  ]);
  return [...candidates]
    .filter((id) => available(id, kind, files.length))
    .slice(0, 3)
    .map(spec);
}
