import { generates } from "./suite-catalog";
import { spec, step, type Step } from "./tools";
import { freshChoice, reusableStep } from "./reuse";
import { conflict, extensionKind, fileKind, supportsInput } from "./workflow";

type RecentRun = {
  kind: string;
  ids: string[];
  presets: Map<string, Step>;
  steps: Step[];
};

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
    !!freshChoice(id) ||
    ["protect", "unlock", "secureZip"].includes(id) ||
    spec(id).fields.some(([key]) => !item.p[key]?.trim());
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
  const safe = steps.map(reusableStep);
  const run = {
    steps: safe,
    kind: selectionKind(inputs),
    ids: [...new Set(steps.map((s) => s.id))],
    presets: new Map(
      safe
        .filter(
          (s, i) =>
            !freshChoice(s.id) &&
            Object.keys(s.p).length &&
            Object.keys(s.p).every((key) => s.p[key] === steps[i].p[key]),
        )
        .map((s) => [s.id, s]),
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
  svg: ["svgOpt", "base64", "convert"],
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

function countIssue(id: string, count: number) {
  if (["vMerge", "aMerge"].includes(id))
    return count < 2 || count > 20 ? "2–20" : undefined;
  if (["compareImages", "pdfCompare", "docDiff"].includes(id))
    return count !== 2 ? "exactly two" : undefined;
  if (
    [
      "subEdit",
      "screenshot",
      "mosaic",
      "mockup",
      "zipExplorer",
      "silence",
      "pdfKeyword",
    ].includes(id) &&
    count !== 1
  )
    return "exactly one";
  if (id === "gif") return count < 2 || count > 40 ? "2–40" : undefined;
  if (
    count < 2 &&
    [
      "combine",
      "merge",
      "collage",
      "duplicates",
      "makeWebp",
      "makeApng",
      "stitch",
      "sprite",
    ].includes(id)
  )
    return "at least two";
}

function available(id: string, kind: string, count: number) {
  if (["vMix", "vReplace"].includes(id)) return kind === "video+audio";
  if (id === "vSub") return kind === "video+srt";
  return !generates(id) && supportsInput(id, kind) && !countIssue(id, count);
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

export type BookmarkPlan = { name: string; steps: Step[] };
export type RepeatPlan = { steps: Step[]; saved: boolean };

export function reuseIssue(files: File[], steps: Step[]) {
  if (!files.length) return;
  const id = steps[0].id;
  if (generates(id))
    return "This tool creates a new file without using your upload.";
  const issue = conflict(files, steps);
  if (issue) return issue.reason;
  // The count after a split or extraction depends on the actual contents.
  // Leave that check to the engine instead of assuming one output per file.
  let count: number | undefined = files.length;
  for (const [index, item] of steps.entries()) {
    const { id } = item;
    if (
      ["vMix", "vReplace", "vSub"].includes(id) &&
      (index || !fileToolFilter(files)(id))
    )
      return id === "vSub"
        ? "Choose one video and one SRT file."
        : "Choose one video and one audio file.";
    const required = count !== undefined && countIssue(id, count);
    if (required)
      return (
        spec(id).label +
        " needs " +
        required +
        " compatible " +
        (required === "exactly one" ? "file." : "files.")
      );
    if (
      [
        "merge",
        "combine",
        "pdf",
        "gif",
        "zip",
        "collage",
        "stitch",
        "aMerge",
        "vMerge",
        "makeWebp",
        "makeApng",
        "vMix",
        "vReplace",
        "vSub",
      ].includes(id)
    )
      count = 1;
    else if (
      [
        "split",
        "render",
        "unzip",
        "archive",
        "tiles",
        "vFrames",
        "gFrames",
        "embedded",
        "responsive",
        "carousel",
        "printSheet",
        "sprite",
      ].includes(id)
    )
      count = undefined;
  }
}

export function repeatPlans(
  files: File[],
  bookmarks: BookmarkPlan[],
  history: RecentOutput[],
  priority: string[],
): RepeatPlan[] {
  if (!files.length) return [];
  const seen = new Set<string>();
  const plans: RepeatPlan[] = [];
  function add(steps: Step[], saved: boolean) {
    const key = JSON.stringify(steps);
    if (seen.has(key) || reuseIssue(files, steps)) return;
    seen.add(key);
    plans.push({ steps, saved });
  }
  for (const item of [...bookmarks].reverse()) add(item.steps, true);
  const kind = selectionKind(files);
  for (const run of new Set(history.map((entry) => entry.run)))
    if (run.kind === kind) add(run.steps, false);
  const rank = new Map(priority.map((id, i) => [id, i]));
  const score = ({ steps }: RepeatPlan) =>
    Math.min(...steps.map(({ id }) => rank.get(id) ?? priority.length));
  return plans.sort((a, b) => score(a) - score(b));
}
