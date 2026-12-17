import { step, type Step } from "./tools";
// Handle explicit requests before a broad term such as “PDF” or “ZIP”
// can select a conversion that drops the user's intended operation.
export function extraCommand(query: string, kind: string): Step | undefined {
  const q = query
    .toLowerCase()
    .replaceAll("colour", "color")
    .replaceAll("normalise", "normalize")
    .replaceAll("stabilise", "stabilize");
  if (kind === "video" && /\b(?:image|png) sequence\b/.test(q))
    return step("vFrames");
  if (kind === "pdf" && /\bextract text\b/.test(q)) return step("text");
  const amount =
    q.match(/(\d+)\s*dpi\b/)?.[1] ?? q.match(/\bdpi (?:to )?(\d+)/)?.[1];
  if (amount) return step("dpi", { dpi: amount });
  const output = q.match(
    /\b(?:to|as|into) (?:an? )?(pdf\/a|pptx|powerpoint|png|image|csv|json|xlsx|excel|pdf|svg|animated webp|apng)\b/,
  )?.[1];
  if (output) {
    const pair: Record<string, Record<string, string>> = {
      md: { pdf: "mdPDF" },
      html: { pdf: "htmlPDF", png: "htmlImage", image: "htmlImage" },
      xlsx: { csv: "excelCsv" },
      csv: { json: "csvJson", xlsx: "csvExcel", excel: "csvExcel" },
      json: { csv: "jsonCsv" },
      pdf: { pptx: "slides", powerpoint: "slides", "pdf/a": "pdfA" },
      gif: { "animated webp": "gWebp" },
      image: { svg: "vector", apng: "makeApng", "animated webp": "makeWebp" },
    };
    const target = pair[kind]?.[output];
    if (target) return step(target);
  }
  const alias: [RegExp, string][] = [
    [
      /\b(?:encrypt|password.protect|protected|password|secure)\b.*\bzip\b|\bzip\b.*\bpassword\b/,
      "secureZip",
    ],
    [/\b(?:md|markdown) to pdf\b/, "mdPDF"],
    [/\b(?:duplicate files|duplicates)\b/, "duplicates"],
    [/\b(?:checksum|sha-?256)\b/, "checksum"],
    [/\b(?:identify|detect|check) (?:the )?(?:file )?type\b/, "typeDetect"],
    [/\b(?:vectori[sz]e|vectori[sz]ation)\b/, "vector"],
    [/\bcollage\b/, "collage"],
    [/\bpalette\b/, "palette"],
    [/\bpick (?:a )?color\b|color picker/, "sample"],
    [/\binvert (?:the )?colors?\b/, "invert"],
    [/\bhistogram\b/, "histogram"],
    [/\b(?:exif|image metadata)\b/, "exif"],
    [/\bcompare\b/, kind === "pdf" ? "pdfCompare" : "compareImages"],
    [/\b(?:blank|empty) pages?\b/, "blank"],
    [/\b(?:gr[ae]yscale|black and white)\b/, kind === "pdf" ? "gray" : "scan"],
    [/\bsearchable\b/, "searchable"],
    [/\bpdf\/a\b/, "pdfA"],
    [/\bredact\b/, "redact"],
    [/\bflatten\b/, "flatten"],
    [/\bpage numbers?\b/, "numbers"],
    [/\bembedded images?\b/, "embedded"],
    [/\bfill\b.*\bforms?\b/, "fill"],
    [/\brepair\b.*pdf/, "repair"],
    [/\b(?:stabili[sz]e|stabili[sz]ation)\b/, "vSteady"],
    [/\b(?:extract|export)\b.*\b(?:subtitles|captions|srt)\b/, "vExtractSub"],
    [/\b(?:add|embed)\b.*\b(?:subtitles|captions|srt)\b/, "vSub"],
    [/\bnormalize\b/, "aNormal"],
    [/\bremove (?:the )?silence\b/, "aSilence"],
    [/\bmono\b/, "aMono"],
    [/\bwaveform\b/, "aWave"],
    [/\bequali[sz]er\b/, "aEq"],
  ];
  if (kind === "audio" && /\bfade (?:in|out)\b/.test(q)) {
    const seconds =
      q.match(/\b(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?\b/)?.[1] ?? "1";
    return step("aFade", {
      fadeIn: /\bin\b/.test(q) ? seconds : "0",
      fadeOut: /\bout\b/.test(q) ? seconds : "0",
    });
  }
  if (kind === "audio" && /\bpitch\b/.test(q)) {
    const pitch = q.match(/([+-]?\d+(?:\.\d+)?)\s*(?:semi)?tones?\b/)?.[1];
    return step(
      "aPitch",
      pitch
        ? {
            pitch: /\b(?:down|lower)\b/.test(q)
              ? String(-Math.abs(+pitch))
              : pitch,
          }
        : {},
    );
  }
  if (kind === "gif" && /\b(?:loop|repeat)\b/.test(q))
    return step("gLoop", { loops: q.match(/\b(\d+)\b/)?.[1] ?? "0" });
  if (kind === "image" && /\breplace (?:the )?background\b/.test(q)) {
    const colour = q.match(/#[\da-f]{6}\b/i)?.[0];
    return step("background", colour ? { colour } : {});
  }
  if (
    /\b(?:add|mix|replace)\b.*\b(?:music|audio|soundtrack)\b/.test(q) &&
    (kind === "video" || /\bvideo\b/.test(q))
  )
    return step(q.includes("replace") ? "vReplace" : "vMix");
  if (/\breverse\b/.test(q)) {
    if (kind === "gif") return step("gReverse");
    if (kind === "video" || kind === "audio")
      return step(kind === "video" ? "vReverse" : "aReverse");
  }
  if (kind === "gif" && /\brotate\b/.test(q))
    return step("gRotate", { degrees: q.match(/90|180|270/)?.[0] ?? "90" });
  if (kind === "video" && /\bloop\b/.test(q))
    return step("vLoop", {
      times: q.match(/\b(\d+)\s*(?:times|x)\b/)?.[1] ?? "2",
    });
  if (
    (kind === "video" && /\bwatermark\b/.test(q)) ||
    (kind === "gif" && /\b(?:add text|caption)\b/.test(q))
  ) {
    const text = query.match(/["“](.+?)["”]/)?.[1];
    return step(kind === "gif" ? "gText" : "vMark", text ? { text } : {});
  }
  if (kind === "image" && /\bsplit\b/.test(q)) {
    const grid = q.match(/(\d+)\s*[x×]\s*(\d+)/);
    return step("tiles", grid ? { cols: grid[1], rows: grid[2] } : {});
  }
  for (const [pattern, id] of alias) if (pattern.test(q)) return step(id);
}
