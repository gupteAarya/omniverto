import { step, spec, type Params, type Step } from "../tools";
import { conflict } from "../workflow";
import { checkPlanSettings } from "../remote-plan";
import { check } from "../image";
import { UnclearIntent } from "../local-intent";
export type Branch = { label: string; steps: Step[] };
const size = (w: number, h = 0) =>
  step("resize", {
    width: String(w),
    height: String(h),
    fit: h ? "Cover" : "Contain",
  });
export const choices: Record<string, () => Step[]> = {
  "Instagram post": () => [step("social", { size: "1080×1350" })],
  "Instagram story": () => [step("social", { size: "1080×1920" })],
  LinkedIn: () => [size(1200, 627)],
  Facebook: () => [size(1200, 630)],
  "X post": () => [size(1600, 900)],
  "YouTube thumbnail": () => [size(1280, 720)],
  "Passport photo": () => [step("passport")],
  Website: () => [size(1200), step("convert", { format: "webp" })],
  JPG: () => [step("convert")],
  PNG: () => [step("convert", { format: "png" })],
  WebP: () => [step("convert", { format: "webp" })],
  PDF: () => [step("pdf")],
  "PDF pages": () => [step("render")],
  "Smaller PDF": () => [step("pdfCompress")],
  MP3: () => [step("aConvert", { format: "mp3" })],
  WAV: () => [step("aConvert", { format: "wav" })],
  M4A: () => [step("aConvert", { format: "m4a" })],
  MP4: () => [step("vConvert")],
  WebM: () => [step("vConvert", { format: "webm" })],
  "Audio track": () => [step("vAudio")],
  "File details": () => [step("fileInfo")],
  ZIP: () => [step("zip")],
};
export function branch(label: string): Branch {
  return { label, steps: choices[label]() };
}
export function branches(p: Params): Branch[] {
  const data = JSON.parse(p.values);
  check(Array.isArray(data) && data.length <= 8, "Choose up to eight outputs.");
  return data.map((b) => {
    check(
      typeof b?.label === "string" &&
        b.label.length <= 100 &&
        Array.isArray(b.steps) &&
        b.steps.length > 0 &&
        b.steps.length <= 6,
      "Check each output.",
    );
    return {
      label: b.label,
      steps: b.steps.map((s: Step) => {
        check(
          s.id !== "versions" &&
            !spec(s.id).fields.some(([k]) =>
              ["values", "password", "data"].includes(k),
            ),
          "Choose a simple file operation for this output.",
        );
        return step(s.id, s.p);
      }),
    };
  });
}
export async function makeVersions(files: File[], p: Params) {
  const { run } = await import("../engine");
  const versions = branches(p);
  check(versions.length >= 2, "Choose at least two outputs.");
  const out: File[] = [];
  let bytes = 0;
  for (const b of versions) {
    b.steps.forEach(checkPlanSettings);
    const issue = conflict(files, b.steps);
    check(!issue, b.label + " · " + issue?.reason);
  }
  for (const [i, b] of versions.entries()) {
    const label =
      b.label
        .trim()
        .replace(/[^\p{L}\p{N} _-]+/gu, "")
        .trim() || "Version " + (i + 1);
    try {
      for (const f of await run(files, b.steps, () => {})) {
        bytes += f.size;
        check(
          out.length < 200 && bytes <= 100000000,
          "Reduce the number or size of outputs.",
        );
        out.push(new File([f], label + " - " + f.name, { type: f.type }));
      }
    } catch (e) {
      throw Error(label + " · " + (e as Error).message);
    }
  }
  return out;
}
export const suggestions = (files: File[]) =>
  Object.keys(choices).filter(
    (label) => !files.length || !conflict(files, choices[label]()),
  );
function simple(text: string, kind: string): Branch | undefined {
  const clean = text
    .trim()
    .toLowerCase()
    .replace(/^(?:(?:a|an|my|the|for|one|as|to|also|another|and) )+/, "")
    .replace(
      / (?:format|version|copy|file|output|application|banner|profile|feed)$/,
      "",
    )
    .replace("jpeg", "jpg");
  const match = Object.keys(choices).find((s) => s.toLowerCase() === clean);
  if (kind === "video" && /^(mp3|wav|m4a)$/.test(clean))
    return {
      label: clean.toUpperCase(),
      steps: [step("vAudio", { format: clean })],
    };
  if (match) return branch(match);
  const aliases: Record<string, string> = {
    instagram: "Instagram post",
    story: "Instagram story",
    "instagram stories": "Instagram story",
    passport: "Passport photo",
    youtube: "YouTube thumbnail",
    web: "Website",
    twitter: "X post",
    x: "X post",
    "linkedin post": "LinkedIn",
    "facebook post": "Facebook",
    "twitter post": "X post",
  };
  if (Object.hasOwn(aliases, clean)) return branch(aliases[clean]);
  const dimensions = clean.match(
    /^(?:resize (?:to )?)?(\d{1,5})\s*(?:[x×]\s*(\d{1,5}))?\s*(?:px|pixels?)?(?: wide)?(?:\s+(?:as )?(png|webp|jpg))?$/,
  );
  if (dimensions && kind !== "pdf") {
    const [, w, h, format] = dimensions;
    return {
      label: clean,
      steps: [
        size(+w, Number(h || 0)),
        ...(format ? [step("convert", { format })] : []),
      ],
    };
  }
}
export function outputRequest(
  query: string,
  kind: string,
  parse: (text: string) => Step[],
): Step[] | undefined {
  const q = query.trim().replace(/[.!?]+$/, "");
  if (/^(?:create |make |generate )?(?:a )?qr\b/i.test(q) || /["“”]/.test(q))
    return;
  const explicit = /^(?:multiple )?(?:outputs|versions)\s*:/i.test(q);
  const bundle =
    /(?:,?\s+(?:then |and )?zip(?: them| all| both| it| together| everything)*|\s+in (?:a |one )?zip)$/i;
  const body = explicit && /[|;]\s*zip$/i.test(q) ? q : q.replace(bundle, "");
  const stripped = explicit
    ? body.replace(/^(?:multiple )?(?:outputs|versions)\s*:\s*/i, "")
    : body
        .replace(
          /^.*?\b(?:suitable for |versions? for |copies for |exports? for |outputs? for |as both |as a |as |into |to |for )(?=(?:an? |my |the |both )?(?:instagram|linkedin|youtube|passport|twitter|facebook|x post|web|png|jpe?g|mp3|wav|m4a|mp4|pdf|\d))/i,
          "",
        )
        .replace(
          /^(?:please )?(?:make|create|export|give me|save|convert|resize)?\s*(?:both )?/i,
          "",
        );
  const parts = explicit
    ? stripped.split(/\s*[|;]\s*/)
    : stripped.split(/\s*(?:,\s*(?:and )?|\s+and\s+|\s*\+\s*|\s*&\s*)/i);
  if (
    parts.length < 2 ||
    (!explicit &&
      /\b(?:pages?|then|watermark|qr|from|trim|rotate|crop|compress|merge|split)\b/i.test(
        body,
      ))
  )
    return;
  const outputs = parts.map((t) => simple(t, kind));
  // A single dimension and a format usually describe one file.
  if (
    !explicit &&
    parts.length === 2 &&
    outputs.some((b) => b?.steps.length === 1 && b.steps[0].id === "resize") &&
    outputs.some((b) => b?.steps[0].id === "convert")
  )
    return;

  if (
    !explicit &&
    (!outputs.every(Boolean) || !/(?:[a-z]{2,}|×)/i.test(stripped))
  )
    return;
  if (parts.length > 8)
    throw new UnclearIntent("Choose up to eight separate outputs.");
  const versions = outputs.map(
    (v, i) => v ?? { label: "Version " + (i + 1), steps: parse(parts[i]) },
  );
  const item = step("versions", { values: JSON.stringify(versions) });
  branches(item.p).forEach((b) => b.steps.forEach(checkPlanSettings));
  return [item, ...(body !== q ? [step("zip")] : [])];
}

// A conversational edit changes just the requested branch, preserving shared steps.
export function editOutputs(
  command: string,
  current: Step[],
  inputKind: string,
): Step[] | undefined {
  const at = current.findIndex((s) => s.id === "versions");
  if (at < 0) return;
  const q = command.trim().replace(/[.!?]+$/, "");
  const remove = q.match(
    /^(?:remove|delete|drop) (?:output|version) #?(\d+)$/i,
  );
  const change = q.match(
    /^(?:make|change|replace|set) (?:output|version) #?(\d+) (?:with |to |as )?(.+)$/i,
  );
  const add = q.match(
    /^(?:add|also make) (?:another |an? )?(?:(?:output|version) (?:for )?)?(.+?)(?: version| output| copy)?$/i,
  );
  if (!remove && !change && !add) return;
  const list = branches(current[at].p);
  const index = Number(remove?.[1] ?? change?.[1]) - 1;
  if ((remove || change) && !list[index])
    throw new UnclearIntent("Choose an existing output number.");
  if (remove) {
    if (list.length <= 2)
      throw new UnclearIntent(
        "Keep at least two versions, or start over for a single file.",
      );
    list.splice(index, 1);
  } else {
    const item = simple(change?.[2] ?? add![1], inputKind);
    if (!item) {
      if (change || / (?:version|output|copy)$/i.test(q))
        throw new UnclearIntent("Name the output format, size or destination.");
      return;
    }
    item.steps.forEach(checkPlanSettings);
    if (change) list[index] = item;
    else if (list.length >= 8)
      throw new UnclearIntent("Choose up to eight separate outputs.");
    else list.push(item);
  }
  return current.map((s, i) =>
    i === at ? step("versions", { values: JSON.stringify(list) }) : s,
  );
}
