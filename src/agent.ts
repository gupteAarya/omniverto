import { catalog, step, type Step } from "./tools";
import { check } from "./image";
export function parse(query: string, files: File[]): Step[] {
  const q = query.toLowerCase(),
    plan: Step[] = [];
  const exact = catalog.find((t) => t.label.toLowerCase() === q.trim());
  if (exact) return [step(exact.id)];
  const clauses = q.split(/\s+(?:and then|then)\s+/);
  if (clauses.length > 1) {
    const nested = clauses.map((clause) => parse(clause, files));
    check(
      nested.every((a) => a.length),
      "One step was unclear. Use the tool names or add it manually.",
    );
    return nested.flat();
  }
  const extension = files[0]?.name.split(".").pop()?.toLowerCase() || "";
  for (const [pattern, id] of [
    [/word to pdf/, "wordPDF"],
    [/excel to pdf/, "excelPDF"],
    [/(?:powerpoint|slides) to pdf/, "slidesPDF"],
    [/pdf to word/, "pdfWord"],
    [/pdf to excel/, "pdfExcel"],
    [/scan qr/, "qrRead"],
    [/extract audio/, "vAudio"],
    [/mute (?:this |the )?video/, "vMute"],
    [/remove metadata/, "strip"],
    [/mirror|flip/, "flip"],
  ] as const)
    if (pattern.test(q)) return [step(id)];
  if (
    /(?:convert|export|save).*pdf/.test(q) &&
    ["docx", "xlsx", "pptx"].includes(extension)
  )
    return [
      step(
        (
          { docx: "wordPDF", xlsx: "excelPDF", pptx: "slidesPDF" } as Record<
            string,
            string
          >
        )[extension],
      ),
    ];
  if (
    ["mp4", "webm", "mov", "mkv", "mp3", "wav", "m4a", "ogg", "gif"].includes(
      extension,
    )
  ) {
    const audio = ["mp3", "wav", "m4a", "ogg"].includes(extension),
      gif = extension === "gif",
      prefix = audio ? "a" : gif ? "g" : "v";
    const amount = q.match(/(\d+)\s*(kb|mb)/),
      width = q.match(/(\d+)\s*(px|pixels|wide)/),
      format = q.match(/(?:to|as)\s+(mp3|wav|m4a|webm|mp4)\b/);
    if (amount && q.includes("compress"))
      return [
        step(prefix + "Compress", {
          maxKB: String(+amount[1] * (amount[2] === "mb" ? 1000 : 1)),
        }),
      ];
    if (width && !audio) return [step(prefix + "Resize", { width: width[1] })];
    if (format)
      return [
        step(
          gif
            ? "gVideo"
            : audio
              ? "aConvert"
              : ["mp3", "wav", "m4a"].includes(format[1])
                ? "vAudio"
                : "vConvert",
          { format: format[1] },
        ),
      ];
  }
  const fmt = q.match(/\b(jpe?g|png|webp)\b/)?.[1]?.replace("jpeg", "jpg");
  const dim = q.match(/(\d+)\s*(?:px)?\s*[x×]\s*(\d+)/);
  const width = dim?.[1] || q.match(/(\d+)\s*(?:px|pixels?|wide|width)/)?.[1];
  const range = q.match(/(\d+)\s*[-–]\s*(\d+)\s*(kb|mb)/);
  const limit = q.match(/(\d+(?:\.\d+)?)\s*(kb|mb)/);
  const pdf = files[0]?.name.toLowerCase().endsWith(".pdf");
  if (/\bunzip\b|extract archive/.test(q)) plan.push(step("unzip"));
  if (/remove (?:the )?background/.test(q)) plan.push(step("remove"));
  if (/\bcrop\b/.test(q) && dim)
    plan.push(step("crop", { width: dim[1], height: dim[2] }));
  if (/rotate/.test(q) && /90|180|270/.test(q))
    plan.push(step("rotate", { degrees: q.match(/90|180|270/)![0] }));
  if (width && !q.includes("crop"))
    plan.push(step("resize", { width, height: dim?.[2] || "0" }));
  if (/merge|combine/.test(q) && pdf) plan.push(step("merge"));
  if (/split/.test(q))
    plan.push(
      step("split", { pages: q.match(/pages?\s+([\d,-]+)/)?.[1] || "all" }),
    );
  if (/\bocr\b|extract text/.test(q)) plan.push(step("text"));
  if (!pdf && /\bpdf\b/.test(q) && !q.includes("extract"))
    plan.push(step("pdf"));
  if (fmt && (!limit || fmt === "png" || pdf))
    plan.push(step(pdf ? "render" : "convert", { format: fmt }));
  if (limit) {
    check(
      fmt !== "png",
      "PNG target-size compression is unavailable. Choose JPG or WebP.",
    );
    const k = limit[2] === "mb" ? 1000 : 1;
    plan.push(
      step("compress", {
        format: fmt || "jpg",
        maxKB: String(+limit[1] * k),
        minKB: String(+(range?.[1] || 0) * k),
      }),
    );
  }
  if (q.includes("rename")) {
    const pattern = query.match(
      /rename(?: them| files)?(?: to| as)?\s+["']?([\w{}-]+)/i,
    )?.[1];
    if (pattern)
      plan.push(step("rename", { pattern: pattern.replace(/1$/, "{index}") }));
  }
  if (/\bzip\b|archive them/.test(q) && !q.includes("unzip"))
    plan.push(step("zip"));
  return plan;
}
export async function plan(
  query: string,
  files: File[],
  model: boolean,
  report: (label: string, steps: Step[]) => void = () => {},
): Promise<{ steps: Step[]; source: string }> {
  check(
    query.trim() && query.length <= 2000,
    "Describe a task in up to 2,000 characters.",
  );
  if (model) {
    const api = (window as any).LanguageModel;
    check(api, "Local AI is unavailable. Turn it off to use quick commands.");
    report("Opening the on-device model…", []);
    const session = await api.create();
    try {
      const schema = catalog.map((t) => [
        t.id,
        t.fields.map(([k, , d, o]) => [k, o || d]),
      ]);
      const instruction =
        "Plan a file operation. Return ONLY JSON array of {id,p} with string values in p. Use only these tools and parameter keys with defaults or choices: " +
        JSON.stringify(schema) +
        ". Return [] if impossible or ambiguous. Input types: " +
        files.map((f) => f.type).join(",") +
        ". Request: " +
        query;
      report("Matching your request to available tools…", []);
      let reply = "";
      if (session.promptStreaming) {
        const stream = session.promptStreaming(instruction);
        let emitted = 0;
        for await (const chunk of stream) {
          reply += chunk;
          check(reply.length <= 32000, "Plan too long.");
          const partial = completeSteps(reply);
          if (partial.length > emitted) {
            emitted = partial.length;
            report("Building your workflow…", partial);
          }
        }
      } else reply = await session.prompt(instruction);

      const data = JSON.parse(reply.replace(/^```(?:json)?|\s*```$/g, ""));
      check(
        Array.isArray(data) && data.length > 0 && data.length <= 12,
        "Could not plan this request.",
      );
      return {
        steps: data.map((t) => step(t.id, t.p || {})),
        source: "On-device AI",
      };
    } finally {
      session.destroy();
    }
  }
  const steps = parse(query, files);
  check(
    steps.length,
    "Try “Resize to 800px, convert to JPG and zip” or choose a tool.",
  );
  return {
    steps,
    source: "Quick commands",
  };
}

// Only display complete, registered operations. The full array is validated again before execution.
function completeSteps(buffer: string) {
  const steps: Step[] = [];
  let depth = 0,
    start = 0,
    quoted = false,
    escaped = false;
  for (let i = 0; i < buffer.length; i++) {
    const c = buffer[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quoted && c === "\\") {
      escaped = true;
      continue;
    }
    if (c === '"') {
      quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    if (c === "{" && depth++ === 0) start = i;
    if (c === "}" && --depth === 0) {
      const item = JSON.parse(buffer.slice(start, i + 1));
      check(steps.length < 12, "Plan too long.");
      steps.push(step(item.id, item.p || {}));
    }
  }
  return steps;
}

export const modelMessages = {
  checking: "Checking this browser for local AI…",
  missing:
    "This browser doesn’t expose Chrome’s built-in AI. Quick commands still work.",
  insecure: "Open Omniverto over HTTPS or localhost to check for local AI.",
  unavailable:
    "Chrome reports that this device or browser configuration can’t run the local model. Quick commands still work.",
  failed:
    "Chrome couldn’t check the local model. Reload to retry, or use quick commands.",
  available:
    "Chrome’s local model is ready. Only instructions and file types reach the planner.",
  downloadable:
    "Chrome needs to download the model. Enable AI and send a request to start the download.",
  downloading:
    "Chrome is downloading the model. You can use quick commands with AI off.",
};
export type ModelStatus = keyof typeof modelMessages;
export function canPlan(status: ModelStatus) {
  return ["available", "downloadable", "downloading"].includes(status);
}
export async function checkModel(): Promise<ModelStatus> {
  if (!window.isSecureContext) return "insecure";
  const api = (window as any).LanguageModel;
  if (!api?.availability) return "missing";
  try {
    const state = await api.availability();
    return Object.hasOwn(modelMessages, state) ? state : "failed";
  } catch {
    return "failed";
  }
}

export type Clarification = {
  reason: string;
  suggestion?: string;
  command?: string;
};
// Suggestions are previews. Only build the proposed workflow after confirmation.
export function clarify(
  query: string,
  files: File[],
  error: string,
): Clarification {
  const q = query.toLowerCase();
  const file = files[0];
  const image =
    !file || (file.type.startsWith("image/") && !/gif/.test(file.type));
  if (!q.trim() || q.length > 2000) return { reason: error };
  if (/png/i.test(q) && /\d\s*(kb|mb)/i.test(q) && image) {
    return {
      reason:
        "Target-size compression supports JPG and WebP. PNG can’t use this size limit.",
      suggestion: query.replace(/\bpng\b/gi, "JPG"),
    };
  }
  if (/smaller|shrink|compress|reduce|lighter/.test(q)) {
    const kind = file?.type.split("/")[0];
    const format =
      file?.type === "application/pdf" || /\bpdf\b/.test(q)
        ? "PDF"
        : file?.type === "image/gif"
          ? "GIF"
          : kind === "video" || kind === "audio"
            ? kind
            : "image";
    return {
      reason:
        "I need a clearer compression target. You can edit the settings before running.",
      suggestion:
        format === "image"
          ? "Compress image to JPG under 200 KB"
          : "Compress " + format,
    };
  }
  if (/resize|scale|dimensions|width/.test(q) && image)
    return {
      reason: "What width should the image be?",
      suggestion: "Resize to 800px wide",
    };
  if (/rotate|turn/.test(q) && image)
    return {
      reason: "How far should the image turn?",
      suggestion: "Rotate image 90 degrees",
    };
  if (/convert|change format/.test(q) && image)
    return {
      reason: "Which output format should I use?",
      suggestion:
        file?.type === "image/jpeg" ? "Convert to PNG" : "Convert to JPG",
    };
  const words = q.match(/[a-z]{4,}/g) ?? [];
  const matches = catalog.filter((tool) =>
    words.some((word) => tool.label.toLowerCase().split(" ").includes(word)),
  );
  if (matches.length === 1)
    return {
      reason: "I found one matching tool. Check that it covers your request.",
      suggestion: matches[0].label,
    };
  return {
    reason: error.startsWith("Try ")
      ? "I couldn’t match that request. Tell me the file type and the result you want, for example “Resize to 800px”."
      : error,
  };
}
