import { chosen, withChoices } from "./step-choices";
import { groups } from "./directory";
import { spec, step, type Step } from "./tools";

import { specialty, generates } from "./suite-catalog";
const extensions: Record<string, string> = {
  image: "jpg jpeg webp png bmp avif heic",
  tiff: "tif tiff",
  video: "mp4 mov mkv webm avi m4v",
  audio: "wav mp3 aac m4a flac ogg opus",
  gif: "gif",
  pdf: "pdf",
  zip: "zip",
  tar: "tar",
  docx: "docx",
  xlsx: "xlsx",
  pptx: "pptx",
  csv: "csv tsv",
  json: "json",
  md: "md markdown",
  html: "htm html",
  srt: "srt",
  text: "txt log b64 base64 ndjson jsonl vtt ts",
  xml: "xml",
  svg: "svg",
  css: "css",
  js: "js mjs cjs",
  raw: "raw nef dng cr2 cr3 arw raf orf rw2 pef srw",
  hdr: "hdr",
};
export function extensionKind(file: File) {
  const dot = file.name.lastIndexOf(".");
  if (dot <= 0) return;
  const ext = file.name.slice(dot + 1).toLowerCase();
  return Object.keys(extensions).find((key) =>
    extensions[key].split(" ").includes(ext),
  );
}
export function fileKind(file: File) {
  const ext = extensionKind(file);
  if (ext && ["raw", "hdr", "svg", "srt"].includes(ext)) return ext;
  if (file.type === "image/tiff" || ext === "tiff") return "tiff";
  if (file.type === "image/svg+xml") return "svg";
  if (file.type === "image/gif") return "gif";
  if (file.type === "application/pdf") return "pdf";
  const type = file.type.split("/")[0];
  if (["image", "audio", "video"].includes(type)) return type;
  return extensionKind(file) ?? "other";
}

// These editors render through the shared canvas decoder. SVG stays a
// distinct file kind until an edit actually produces a raster image.
export const imageEditors = new Set([
  "convert",
  "compress",
  "resize",
  "crop",
  "rotate",
  "flip",
  "remove",
  "watermark",
  "combine",
  "upscale",
  "obscure",
  "editor",
  "strip",
  "scan",
]);

const accepts: Record<string, string[]> = {
  makeApng: ["image"],
  makeWebp: ["image"],
  mdPDF: ["md"],
  htmlPDF: ["html"],
  htmlImage: ["html"],
  csvExcel: ["csv"],
  excelCsv: ["xlsx"],
  csvJson: ["csv"],
  jsonCsv: ["json"],
  vSub: ["video", "srt"],
  vMix: ["video", "audio"],
  vReplace: ["video", "audio"],
  pdf: ["image", "svg"],
  wordPDF: ["docx"],
  excelPDF: ["xlsx"],
  slidesPDF: ["pptx"],
  pdfWord: ["pdf"],
  pdfExcel: ["pdf"],
  scan: ["image"],
  qrRead: ["image", "svg"],
  gif: ["image", "svg"],
  compress: ["image", "pdf"],
  rotate: ["image", "pdf"],
  text: ["image", "pdf", "svg"],
  watermark: ["image", "pdf"],
  unzip: ["zip"],
  archive: ["zip", "tar"],
};
const outputs: Record<string, string> = {
  vector: "svg",
  exif: "json",
  sample: "json",
  embedded: "image",
  slides: "pptx",
  vInfo: "json",
  vSub: "video",
  vMix: "video",
  vReplace: "video",
  vExtractSub: "srt",
  aWave: "image",
  gWebp: "image",
  makeWebp: "image",
  makeApng: "image",
  mdPDF: "pdf",
  htmlPDF: "pdf",
  htmlImage: "image",
  csvExcel: "xlsx",
  excelCsv: "csv",
  jsonCsv: "csv",
  csvJson: "json",
  secureZip: "zip",
  checksum: "text",
  typeDetect: "json",
  duplicates: "json",
  fileInfo: "json",
  pdf: "pdf",
  render: "image",
  wordPDF: "pdf",
  excelPDF: "pdf",
  slidesPDF: "pdf",
  pdfWord: "docx",
  pdfExcel: "xlsx",
  scan: "image",
  gif: "gif",
  qr: "image",
  vFrames: "image",
  gFrames: "image",
  gVideo: "video",
  vAudio: "audio",
  text: "text",
  qrRead: "text",
  inspect: "text",
  zip: "zip",
  unzip: "unknown",
};
const families = {
  Images: "image",
  PDFs: "pdf",
  Videos: "video",
  Audio: "audio",
  GIFs: "gif",
};
function allowed(id: string) {
  const tool = specialty.get(id);
  if (tool) return tool.inputs;
  if (accepts[id]) return accepts[id];
  for (const [group, kind] of Object.entries(families))
    if (groups[group].includes(id)) return [kind];
  return [];
}
export function supportsInput(id: string, kind: string) {
  if (kind === "svg" && imageEditors.has(id)) return true;
  const kinds = allowed(id);
  return !kinds.length || kinds.includes("any") || kinds.includes(kind);
}
export function outputKind(s: Step, kind: string): string {
  if (kind === "svg" && imageEditors.has(s.id)) return "image";
  const tool = specialty.get(s.id);
  if (tool) {
    if (s.id === "silence" && s.p.mode === "Trim to WAV") return "audio";
    if (s.id === "cmyk" && s.p.mode === "CMYK TIFF") return "tiff";
    if (s.id === "minify")
      return s.p.language === "Auto" ? kind : s.p.language.toLowerCase();
    if (["ts", "vtt", "ndjson"].includes(tool.output)) return "text";
    if (tool.output === "tsv") return "csv";
    return tool.output;
  }
  if (s.id === "archive") return s.p.format.toLowerCase();
  return (
    outputs[s.id] ??
    (kind === "unknown" && allowed(s.id).length === 1 ? allowed(s.id)[0] : kind)
  );
}
const variants = [
  { image: "resize", video: "vResize", gif: "gResize", pdf: "pageSize" },
  { image: "rotate", video: "vRotate", pdf: "pdfRotate", gif: "gRotate" },
  { image: "crop", video: "vCrop", gif: "gCrop", pdf: "pdfCrop" },
  {
    image: "compress",
    video: "vCompress",
    audio: "aCompress",
    gif: "gCompress",
    pdf: "pdfCompress",
  },
  { audio: "aTrim", video: "trim" },
  { audio: "aMerge", video: "vMerge", pdf: "merge", image: "combine" },
] as Record<string, string>[];
export function variant(id: string, kind: string) {
  return variants.find((row) => Object.values(row).includes(id))?.[kind] ?? id;
}
export type Conflict = { reason: string; fix?: Step[]; label?: string };
export function conflict(files: File[], steps: Step[]): Conflict | undefined {
  if (steps.length > 12)
    return {
      reason: "You can have up to 12 steps. Remove a step to continue.",
    };
  let kinds = new Set(files.length ? files.map(fileKind) : ["unknown"]);
  for (const [index, s] of steps.entries()) {
    if (index && generates(s.id))
      return {
        reason:
          spec(s.id).label + " creates a new file. Move it to the first step.",
      };
    const bad = [...kinds].find(
      (k) => k !== "unknown" && !supportsInput(s.id, k),
    );
    if (bad) {
      const id = variant(s.id, bad);
      const reason =
        "Step " +
        (index + 1) +
        " · " +
        spec(s.id).label +
        " can’t process " +
        bad +
        " files.";
      if (id !== s.id && kinds.size === 1) {
        const fix = steps.slice();
        fix[index] = step(id, s.p);
        return { reason, fix, label: "Use " + spec(id).label };
      }
      return {
        reason:
          reason +
          (kinds.size > 1
            ? " Separate the file types or remove the incompatible files."
            : " Change or remove this step."),
      };
    }
    kinds = new Set([...kinds].map((k) => outputKind(s, k)));
  }
}

export function normalize(query: string) {
  return query
    .trim()
    .split(/("[^"\n]*"|“[^”\n]*”|'[^'\n]*')/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/\s+/g, " ")
            .replace(
              /\b(?:compres{1,3}|compr(?:es|se)s|comrpess|shrink|reduce (?:the )?(?:file )?size(?: of)?)\b/gi,
              "compress",
            )
            .replace(/\b(?:reszie|resise|rezise|scale)\b/gi, "resize")
            .replace(
              /\b(?:conver|covert|convet|converrt|conert)\b/gi,
              "convert",
            )
            .replace(
              /\b(?:bundle|pack) (?:them|everything|it|these)(?: (?:into|as) (?:a )?zip)?\b/gi,
              "zip",
            )
            .replace(/\b(?:kilobytes?|kib)\b/gi, "KB")
            .replace(/\bmegabytes?\b/gi, "MB")
            .replace(/\b(?:also|please|actually)\s+/gi, "")
            .replace(/\b(?:a|an) (?=gif|pdf|jpg|png|mp4|webp|zip\b)/gi, ""),
    )
    .join("");
}
const compressors = [
  "compress",
  "pdfCompress",
  "vCompress",
  "aCompress",
  "gCompress",
];
export function limitOf(query: string) {
  const match = query.match(/(\d+(?:\.\d+)?)\s*(kb|mb)\b/i);
  return match
    ? String(
        Math.round(+match[1] * (match[2].toLowerCase() === "mb" ? 1000 : 1)),
      )
    : undefined;
}
export function directEdit(query: string, current: Step[]): Step[] | undefined {
  if (!current.length) return;
  const q = normalize(query)
    .toLowerCase()
    .replace(/[.!?]$/, "");
  const next = current.slice();
  // Address a field explicitly when several tools share it.
  const target = q.match(/\bstep (\d+)\b/);
  const field = q.match(
    /\b(width|height|quality|opacity|speed|volume|fps|start|end|angle|format)\b(?: (?:of |on |in |for )?step \d+)?(?: to| of| is| at| =|:)?\s*(\d+(?:\.\d+)?|webp|jpe?g|png|mp4|webm|mp3|wav|m4a)(?:\s*(?:%|px|pixels|seconds?|s|x|degrees))?$/,
  );
  const format = q.match(
    /^(?:(?:use|export|make|it|them|as|instead|change|to|switch|convert|save|output|in)\s+)*(webp|jpe?g|png|mp4|webm|mp3|wav|m4a)(?: instead)?$/,
  );
  if (field || format) {
    const name = field?.[1] ?? "format";
    const key = name === "angle" ? "degrees" : name === "speed" ? "rate" : name;
    const value = (field?.[2] ?? format![1]).replace("jpeg", "jpg");
    const matching = next
      .map((s, i) =>
        Object.hasOwn(s.p, key) && (!target || Number(target[1]) === i + 1)
          ? i
          : -1,
      )
      .filter((i) => i >= 0);
    if (matching.length > 1)
      throw Error(
        "Several steps have that setting. Include the step number, for example “Step " +
          (matching[0] + 1) +
          " " +
          name +
          " to " +
          value +
          "”.",
      );
    if (matching.length) {
      const at = matching[0],
        item = next[at];
      if (item.id === "compress" && value === "png")
        throw Error(
          "PNG can’t use a size limit. Remove compression first, or use WebP.",
        );
      next[at] = withChoices(
        step(item.id, { ...item.p, [key]: value }),
        [key],
        item,
      );
      return next;
    }
    if (target)
      throw Error(
        "That step doesn’t have a " +
          name +
          " setting. Check its number and try again.",
      );
  }
  const move = q.match(
    /^(?:move|put) (?:step )?(\d+) (before|after|to) (?:step )?(\d+)$/,
  );
  if (move) {
    const from = +move[1] - 1,
      to = +move[3] - 1;
    if (!next[from] || !next[to] || from === to)
      throw Error("Choose two different steps.");
    const [item] = next.splice(from, 1);
    next.splice(
      move[2] === "to"
        ? to
        : to - Number(from < to) + Number(move[2] === "after"),
      0,
      item,
    );
    return next;
  }
  const remove = q.match(
    /^(?:remove|drop|delete|skip|without) (?:the )?(.+?)(?: step)?$/,
  );
  if (remove && !/background|metadata|them|sound|audio/.test(remove[1])) {
    const key = remove[1];
    const found = next
      .map((s, i) =>
        [
          "step " + (i + 1),
          s.id.toLowerCase(),
          spec(s.id).label.toLowerCase(),
          i === next.length - 1 ? "last" : "",
        ].includes(key)
          ? i
          : -1,
      )
      .filter((i) => i >= 0);
    if (found.length !== 1 || next.length === 1)
      throw Error("Choose a step number to remove and keep at least one step.");
    next.splice(found[0], 1);
    return next;
  }
  const limit = limitOf(q);
  if (target && limit) {
    const at = Number(target[1]) - 1;
    if (!next[at]?.p.maxKB)
      throw Error("Choose a compression step for that size limit.");
    next[at] = step(next[at].id, { ...next[at].p, maxKB: limit });
    return next;
  }
  const compressionSteps = next
    .map((s, i) => (compressors.includes(s.id) ? i : -1))
    .filter((i) => i >= 0);
  const index = compressionSteps[0] ?? -1;
  if (index >= 0) {
    const s = next[index];
    if (/^(?:compress further|make (?:it|them) (?:even )?smaller)$/.test(q)) {
      if (compressionSteps.length > 1)
        throw Error(
          "Several steps have a size limit. Include the step number.",
        );
      next[index] = step(s.id, {
        ...s.p,
        maxKB: String(Math.max(1, Math.floor(+s.p.maxKB * 0.75))),
      });
    } else if (
      limit &&
      /^(?:(?:make|change|set|to|it|that|the|them|size|limit|target|under|below|each|instead|compress|maximum|max)\s+)*\d+(?:\.\d+)?\s*(?:kb|mb)(?: each| instead)?$/.test(
        q,
      )
    ) {
      if (compressionSteps.length > 1)
        throw Error(
          "Several steps have a size limit. Include the step number.",
        );
      next[index] = withChoices(
        step(s.id, { ...s.p, maxKB: limit }),
        ["maxKB"],
        s,
      );
    } else return;
    return next;
  }
}
// Apply edits to the same source files. Keep output packaging last.
export function integrate(current: Step[], additions: Step[], query: string) {
  if (!current.length) return additions;
  const next = current.slice();
  for (const item of additions) {
    const same = next.findIndex((s) => s.id === item.id);
    if (same >= 0 && !/\b(?:another|again)\b/i.test(query)) {
      const previous = next[same];
      const p = { ...previous.p };
      for (const [key, value] of Object.entries(item.p)) {
        if (
          key === "format" &&
          !/\b(?:webp|jpe?g|png|mp4|webm|mp3|wav|m4a)\b/i.test(query)
        )
          continue;
        if (key === "minKB" && !/\d\s*[-–]/.test(query)) continue;
        if (
          chosen(item, key) ||
          value !== step(item.id).p[key] ||
          (key === "height" && /[x×]\s*\d/.test(query))
        )
          p[key] = value;
      }
      next[same] = withChoices(step(item.id, p), [], previous, item);
      continue;
    }
    const before =
      item.id === "zip"
        ? []
        : item.id === "rename"
          ? ["zip"]
          : ["rename", "zip"];
    if (
      [
        "resize",
        "vResize",
        "gResize",
        "vCrop",
        "gCrop",
        "crop",
        "rotate",
        "vRotate",
        "trim",
        "aTrim",
        "remove",
        "flip",
      ].includes(item.id)
    )
      before.push(...compressors, "convert", "vConvert", "pdf");
    // A resize following a type conversion belongs on the output side of that conversion.
    const lastConversion = next.reduce(
      (at, s, i) => (outputs[s.id] && !["zip", "pdf"].includes(s.id) ? i : at),
      -1,
    );
    const at = next.findIndex(
      (s, i) => i > lastConversion && before.includes(s.id),
    );
    next.splice(at < 0 ? next.length : at, 0, item);
  }
  return next;
}
export function summary(previous: Step[], next: Step[]) {
  const added = next.filter((s) => !previous.includes(s));
  if (!previous.length)
    return (
      next.map((s) => spec(s.id).label).join(" → ") +
      ". Review the settings, then run when ready."
    );
  if (!added.length) {
    if (next.length < previous.length)
      return (
        "Removed " +
        previous
          .filter((s) => !next.includes(s))
          .map((s) => spec(s.id).label)
          .join(", ") +
        "."
      );
    return "New order · " + next.map((s) => spec(s.id).label).join(" → ");
  }
  return (
    added
      .map((s) => {
        const before = previous.find((t) => t.id === s.id);
        const changedKey =
          before &&
          Object.keys(s.p).find(
            (key) =>
              before.p[key] !== s.p[key] &&
              !/password|text|pattern|name|^(values|data|cues|phone|email|ssid|seller|buyer|items)$/i.test(
                key,
              ),
          );
        const key =
          changedKey ||
          (s.p.maxKB
            ? "maxKB"
            : s.p.width
              ? "width"
              : s.p.format
                ? "format"
                : null);
        const units =
          key === "maxKB"
            ? " KB"
            : key === "width" || key === "height"
              ? " px"
              : key === "quality" || key === "opacity"
                ? "%"
                : "";
        return (
          (before ? "Updated " : "Added ") +
          spec(s.id).label +
          (key
            ? " · " +
              (before && before.p[key] !== s.p[key]
                ? before.p[key] + units + " → "
                : "") +
              s.p[key] +
              units
            : "") +
          "."
        );
      })
      .join(" ") +
    (added.some((s) => s.id.endsWith("esize")) && next.some((s) => s.p.maxKB)
      ? " Resizing first keeps the size limit on the final file."
      : "")
  );
}

// Recovery changes are always previews. The user decides whether to apply one.
export function recovery(message: string, steps: Step[]) {
  const at = Number(message.match(/^(\d+) \//)?.[1]) - 1;
  const item = steps[at];
  if (!item) return;
  if (
    item.p.maxKB &&
    /size range|too small|size limit|target size|exceeds maximum/i.test(message)
  ) {
    const maxKB = Math.max(
      Math.ceil(Number(item.p.maxKB) * 1.5),
      Number(item.p.minKB) || 1,
    );
    if (!(maxKB > 0 && maxKB <= 100000)) return;
    const fix = steps.slice();
    fix[at] = step(item.id, { ...item.p, maxKB: String(maxKB) });
    return { label: "Try " + maxKB + " KB", fix };
  }
  if (
    item.id === "gif" &&
    /2.?40 images/.test(message) &&
    steps[at - 1]?.id === "vFrames"
  ) {
    const fps = +steps[at - 1].p.fps;
    if (fps <= 1) return;
    const fix = steps.slice();
    fix[at - 1] = step("vFrames", { fps: "1" });
    fix[at] = step("gif", { ...item.p, fps: "1" });
    return { label: "Sample 1 frame per second", fix };
  }
}
