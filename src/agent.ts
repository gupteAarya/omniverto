import { outputRequest } from "./extras/versions";
import { requestedStep } from "./step-choices";
import {
  taskClauses,
  exactTask,
  requireRecognizedClause,
  containsPrivateInstruction,
  UnclearIntent,
  UnmatchedTask,
} from "./local-intent";
import { extraCommand } from "./extra-commands";
import { catalog, step, videoToGif, type Step } from "./tools";
import {
  validatePlan,
  planningFields,
  privateField,
  checkPlanSettings,
} from "./remote-plan";
import { check } from "./image";
import { fileKind, normalize, limitOf, variant, outputKind } from "./workflow";

class PngSizeLimit extends Error {}

export function parse(
  query: string,
  files: File[],
  kind = files[0] ? fileKind(files[0]) : "unknown",
  preferred: string[] = [],
): Step[] {
  const qr = query
    .trim()
    .match(/^(?:make|generate|create) (?:a )?qr(?: code)? (?:for |of )?(.+)$/i);
  if (qr && qr[1].toLowerCase() !== "code")
    return [step("qr", { text: qr[1] })];
  const exact = exactTask(query);
  query = normalize(query);
  const q = query.toLowerCase(),
    plan: Step[] = [];
  const task = q
    .replace(/[.!?]$/, "")
    .replace(/^(?:(?:generate|make|create|use) (?:an? )?)/, "");
  if (exact && !(exact.id === "gif" && kind === "video")) {
    if (exact.id === "mockup" && /^(phone|browser) mockup$/.test(task))
      return [
        step("mockup", {
          layout: task.startsWith("phone") ? "Phone" : "Browser",
        }),
      ];
    if (exact.id === "screenshot") {
      const layout = /^(twitter|x) post/.test(task)
        ? "X"
        : task.startsWith("instagram")
          ? "Instagram"
          : task.startsWith("facebook")
            ? "Facebook"
            : task.startsWith("youtube")
              ? "YouTube"
              : task.startsWith("code")
                ? "Code"
                : "Auto";
      return [
        step("screenshot", {
          layout,
          mode: task === "social post maker" ? "Post" : "Code",
          theme: ["Instagram", "Facebook", "YouTube", "X"].includes(layout)
            ? "Light"
            : "Dark",
        }),
      ];
    }
    if (exact.id === "urlCodec" && /^(?:decode url|url decoder)$/.test(task))
      return [step("urlCodec", { mode: "Decode" })];
    if (["watermark", "pdfMark", "vMark", "gText"].includes(exact.id)) {
      const target =
        exact.id === "watermark"
          ? (
              { pdf: "pdfMark", video: "vMark", gif: "gText" } as Record<
                string,
                string
              >
            )[kind]
          : undefined;
      return [step(target ?? exact.id, { text: "" })];
    }
    return [step(exact.id)];
  }
  const clauses = taskClauses(query);
  if (clauses.length > 1) {
    for (const clause of clauses) {
      const items = parse(clause, files, kind, preferred);
      check(
        items.length,
        "I couldn’t match “" +
          clause +
          "”. Try a tool name or add it separately.",
      );
      for (const item of items) {
        kind = outputKind(item, kind);
        plan.push(item);
      }
    }
    return plan;
  }
  if (kind === "unknown") {
    const subject = q.split(/\b(?:into|to|as)\b/)[0];
    kind = subject.match(/\b(video|audio|gif|pdf|image)s?\b/)?.[1] ?? kind;
  }
  if (
    kind === "image" &&
    /^resize(?: (?:this|my|the))?(?: (?:photo|it|picture))?$/.test(q)
  ) {
    const target = preferred.find((id) =>
      ["resize", "examPhoto", "social"].includes(id),
    );
    if (target) return [step(target)];
  }
  if (
    kind === "image" &&
    /^(?:turn|convert|encode) (?:this|my|the)?\s*(?:image|photo|it)? (?:in)?to base64$/.test(
      q,
    )
  )
    return [step("base64")];
  if (/^minify (?:this |my )?(?:css|js|javascript|html)$/.test(q))
    return [
      step("minify", {
        language: q.split(" ").pop()!.toUpperCase().replace("JAVASCRIPT", "JS"),
      }),
    ];
  const extra = extraCommand(query, kind);
  if (extra) return [extra];
  if (
    /^(?:trim|cut|crop)(?: (?:the|this|my))?(?: (?:clip|video|audio|image|photo|gif|it))?$/.test(
      q,
    )
  )
    return [step(variant(q.startsWith("crop") ? "crop" : "trim", kind))];
  const mark = query.match(
    /(?:watermark|stamp)(?: (?:saying|with|it|text|of))*\s+["“']([^"”']+)["”']/i,
  );
  if (
    mark ||
    /^(?:add )?(?:a )?(?:watermark|stamp)(?: (?:this|image|pdf|photo))?$/.test(
      q,
    )
  ) {
    const id =
      kind === "pdf" ? "pdfMark" : kind === "gif" ? "gText" : "watermark";
    const placement =
      mark &&
      query
        .replace(mark[0], "")
        .match(
          /\b(top left|top right|bottom left|bottom right|cent(?:er|re))\b/i,
        )?.[1];
    if (mark && placement && id !== "gText") {
      const position = placement
        .toLowerCase()
        .replace("centre", "center")
        .replace(/^./, (c) => c.toUpperCase());
      return [requestedStep(id, { text: mark[1], position })];
    }
    return [step(id, { text: mark?.[1] ?? "" })];
  }
  if (kind === "audio" && /\bvolume\b/.test(q)) {
    const volume = q.match(/(\d+)\s*%/)?.[1];
    return [volume ? requestedStep("aVolume", { volume }) : step("aVolume")];
  }
  if (/\b(?:to|as) (?:images?|pictures?)\b/.test(q) && kind === "pdf")
    return [step("render")];
  if (kind === "pdf" && /\b(?:protect|unlock)\b/.test(q))
    return [step(q.includes("unlock") ? "unlock" : "protect")];
  if (/\b(?:extract|pull|take) (?:the )?(?:audio|sound)\b/.test(q))
    return [
      step("vAudio", { format: q.match(/\b(mp3|wav|m4a)\b/)?.[1] ?? "mp3" }),
    ];
  if (/\b(?:speed|playback|faster|slower)\b/.test(q)) {
    const rate = q.match(/\b(0\.5|0\.75|1\.25|1\.5|1|2)\s*[x×]?\b/)?.[1];
    if (rate)
      return [
        requestedStep(
          kind === "gif" ? "gSpeed" : kind === "audio" ? "aSpeed" : "vSpeed",
          { rate },
        ),
      ];
  }

  const limitKB = limitOf(q);
  const resolution = q.match(/(\d+)\s*(?:px|pixels?)?\s*[x×]\s*(\d+)/);
  const widthPx =
    resolution?.[1] ??
    q.match(/(\d+)\s*(?:px|pixels?|wide|width)/)?.[1] ??
    q.match(/^resize\b.*\s(\d+)[.!?]?$/)?.[1];
  if (
    /\b(?:to|into|as|create|make) (?:animated )?gif\b/.test(q) &&
    kind !== "gif"
  ) {
    return kind === "video" ? videoToGif() : [step("gif")];
  }
  if (/\b(?:trim|cut|clip)\b/.test(q)) {
    const range = q.match(
      /(\d+(?:\.\d+)?)\s*(?:s|seconds?)?\s*(?:to|[-–])\s*(\d+(?:\.\d+)?)/,
    );
    const first = q.match(/first (\d+(?:\.\d+)?)/);
    if (range || first)
      return [
        requestedStep(variant("trim", kind), {
          start: range?.[1] ?? "0",
          end: range?.[2] ?? first![1],
        }),
      ];
  }
  if (/\b(?:mute|remove (?:the )?(?:sound|audio))\b/.test(q))
    return [step("vMute")];
  if (/extract (?:the )?frames/.test(q))
    return [step(kind === "gif" ? "gFrames" : "vFrames")];
  if (
    /\b(?:combine|merge|join)\b/.test(q) &&
    !q.includes("pdf") &&
    kind !== "unknown"
  )
    return [step(variant("merge", kind))];
  if (/\brotate\b/.test(q) && /90|180|270/.test(q) && kind === "video")
    return [requestedStep("vRotate", { degrees: q.match(/90|180|270/)![0] })];
  if (/\b(?:video|audio|gif)\b/.test(kind)) {
    const format = q.match(/(?:to|as)\s+(mp3|wav|m4a|webm|mp4)\b/);
    if (format) {
      if (kind === "gif" && format[1] !== "mp4")
        throw Error(
          "GIF to video exports MP4. Choose MP4 or add a separate conversion step.",
        );
      if (limitKB && /\d+\s*[-–]\s*\d+\s*(?:kb|mb)/.test(q))
        throw Error(
          "Media compression supports a maximum file size. Remove the minimum size.",
        );
      const audio = ["mp3", "wav", "m4a"].includes(format[1]);
      const conversion = requestedStep(
        kind === "gif"
          ? "gVideo"
          : audio
            ? kind === "audio"
              ? "aConvert"
              : "vAudio"
            : "vConvert",
        { format: format[1] },
      );
      if (!limitKB) return [conversion];
      if (!["mp3", "mp4"].includes(format[1]))
        throw Error(
          "Target-size media compression exports MP3 or MP4. Choose one of those formats or remove the size limit.",
        );
      const compress = requestedStep(audio ? "aCompress" : "vCompress", {
        maxKB: limitKB,
      });
      return (audio && kind === "audio") || (!audio && kind === "video")
        ? [compress]
        : [conversion, compress];
    }
    if (widthPx && kind !== "audio" && !/crop/.test(q)) {
      if (resolution)
        throw Error(
          "Video and GIF resizing preserve the aspect ratio. Give the output width, or choose the crop tool.",
        );
      plan.push(requestedStep(variant("resize", kind), { width: widthPx }));
    }
    if (limitKB && /\d+\s*[-–]\s*\d+\s*(?:kb|mb)/.test(q))
      throw Error(
        "Media compression supports a maximum file size. Remove the minimum size.",
      );
    if (limitKB)
      plan.push(requestedStep(variant("compress", kind), { maxKB: limitKB }));
    else if (/\bcompress\b|make .*smaller/.test(q))
      plan.push(step(variant("compress", kind)));
    if (plan.length) return plan;
  }
  if (/\b(?:mirror|flip)\b/.test(q)) {
    const axis = q.match(/\b(horizontal|vertical)(?:ly)?\b/)?.[1];
    return [
      axis
        ? requestedStep("flip", {
            axis: axis === "vertical" ? "Vertical" : "Horizontal",
          })
        : step("flip"),
    ];
  }
  for (const [pattern, id] of [
    [/word to pdf/, "wordPDF"],
    [/excel to pdf/, "excelPDF"],
    [/(?:powerpoint|slides) to pdf/, "slidesPDF"],
    [/pdf to word/, "pdfWord"],
    [/pdf to excel/, "pdfExcel"],
    [/scan qr/, "qrRead"],
    [/remove metadata/, "strip"],
  ] as const)
    if (pattern.test(q)) return [step(id)];
  if (
    /(?:convert|export|save).*pdf/.test(q) &&
    ["docx", "xlsx", "pptx"].includes(kind)
  )
    return [
      step(
        (
          { docx: "wordPDF", xlsx: "excelPDF", pptx: "slidesPDF" } as Record<
            string,
            string
          >
        )[kind],
      ),
    ];
  const target = q.match(
    /\b(?:to|as|into) (jpe?g|png|webp|pdf|svg|gif|mp4|webm|mp3|wav|m4a|csv|xlsx|json)\b/,
  )?.[1];
  const fmt = (
    target
      ? target.match(/^(jpe?g|png|webp)$/)?.[1]
      : q.match(/\b(jpe?g|png|webp)\b/)?.[1]
  )?.replace("jpeg", "jpg");
  const range = q.match(/(\d+)\s*[-–]\s*(\d+)\s*(kb|mb)/);
  const limit = q.match(/(\d+(?:\.\d+)?)\s*(kb|mb)/);
  const pdf = kind === "pdf";
  if (/\bunzip\b|extract archive/.test(q)) plan.push(step("unzip"));
  if (/remove (?:the )?background/.test(q)) plan.push(step("remove"));
  if (/\bcrop\b/.test(q) && resolution)
    plan.push(
      step(variant("crop", kind), {
        width: resolution[1],
        height: resolution[2],
      }),
    );
  if (/rotate/.test(q) && /90|180|270/.test(q))
    plan.push(requestedStep("rotate", { degrees: q.match(/90|180|270/)![0] }));
  if (widthPx && !q.includes("crop")) {
    if (kind === "pdf")
      throw Error(
        "PDF page sizes use points. Choose Resize PDF pages to set both dimensions.",
      );
    plan.push(
      requestedStep(
        variant("resize", kind),
        resolution
          ? { width: widthPx, height: resolution[2] }
          : { width: widthPx },
      ),
    );
  }
  if (
    /merge|combine/.test(q) &&
    (pdf || (kind === "unknown" && q.includes("pdf")))
  )
    plan.push(step("merge"));
  if (/split/.test(q))
    plan.push(
      step("split", {
        pages: q.match(/pages?\s+([\d,\s-]+)/)?.[1].trim() || "all",
      }),
    );
  if (/\bocr\b|extract text/.test(q)) plan.push(step("text"));
  if (
    !pdf &&
    /\b(?:to|as|into) pdf\b/.test(q) &&
    !/extract|split|merge|combine/.test(q)
  )
    plan.push(step("pdf"));
  if (fmt && (!limit || fmt === "png" || pdf))
    plan.push(requestedStep(pdf ? "render" : "convert", { format: fmt }));
  if (limit) {
    if (fmt === "png")
      throw new PngSizeLimit(
        "Target-size compression supports JPG and WebP. PNG can’t use this size limit.",
      );
    if (range && ((pdf && !fmt) || plan.some((s) => s.id === "pdf")))
      throw Error(
        "PDF compression supports a maximum file size. Remove the minimum size.",
      );
    const k = limit[2] === "mb" ? 1000 : 1;
    plan.push(
      requestedStep(
        (pdf && !fmt) || plan.some((s) => s.id === "pdf")
          ? "pdfCompress"
          : "compress",
        {
          ...(fmt ? { format: fmt } : {}),
          maxKB: String(+(range?.[2] ?? limit[1]) * k),
          ...(range ? { minKB: String(+range[1] * k) } : {}),
        },
      ),
    );
  }
  if (!limit && /\bcompress\b|make .*smaller/.test(q))
    plan.push(step(pdf ? "pdfCompress" : "compress"));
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
export function localPlan(
  query: string,
  files: File[],
  inputKind?: string,
  preferred: string[] = [],
): Step[] {
  let kind =
    inputKind ??
    (files.length && files.every((f) => fileKind(f) === fileKind(files[0]))
      ? fileKind(files[0])
      : "unknown");
  // Keep shared edits before the split. Never split text embedded in a QR or caption.
  const split =
    !/["“”']|\b(?:qr|caption|watermark)\b|^(?:multiple )?(?:versions|outputs)\s*:/i.test(
      query,
    ) &&
    query.match(
      /^(.+?)(?:,?\s+(?:and then|then|and)\s+|,\s*)((?:export|convert|save)\b.+)$/i,
    );
  if (split && /(?: and |,|[+&])/i.test(split[2])) {
    const paths = outputRequest(split[2], kind, (part) =>
      localPlan(part, files, kind, preferred),
    );
    if (paths) {
      const shared = localPlan(split[1], files, kind, preferred);
      check(
        !shared.some((s) => s.id === "versions" || s.id === "zip") &&
          shared.length + paths.length <= 12,
        "Use one set of versions after the shared edits.",
      );
      return [...shared, ...paths];
    }
  }
  const versions = outputRequest(query, kind, (part) =>
    localPlan(part, files, kind, preferred),
  );
  if (versions) return versions;
  // QR payloads and exact catalogue names can themselves contain conjunctions.
  const clauses =
    exactTask(query) ||
    /^(?:make|create|generate) (?:a )?qr(?: code)? (?:for |of )/i.test(
      query.trim(),
    )
      ? [query]
      : taskClauses(query);
  const steps: Step[] = [];
  for (const clause of clauses) {
    const normalized = normalize(clause).toLowerCase();
    const source = normalized.match(
      /^(?:(?:convert|turn|resize|compress|rotate|crop|trim|merge|split|combine) (?:from )?)?(?:(?:this|these|the|my) )?(image|photo|picture|svg|png|jpe?g|webp|pdf|video|audio|gif)s?\b/,
    )?.[1];
    const declared =
      source && /^(?:photo|picture|png|jpe?g|webp)$/.test(source)
        ? "image"
        : source;
    const svgImage =
      kind === "svg" && /^(image|photo|picture)$/.test(source ?? "");
    if (declared && kind !== "unknown" && kind !== declared && !svgImage) {
      throw new UnclearIntent(
        `This step specifies ${declared} files, but the available input is ${kind}. Check the file or change the step.`,
      );
    }
    if (declared && kind === "unknown") kind = declared;
    if (kind === "unknown" && /\b(?:to|into|as) gif\b/.test(normalized)) {
      throw new UnclearIntent(
        "Should the GIF be made from images or from a video? Specify the source or attach the file.",
      );
    }
    const parsed = parse(clause, files, kind, preferred);
    requireRecognizedClause(clause, parsed, clauses.length === 1);
    const requestedFormat = normalized.match(
      /\b(?:to|as|into) (jpg|jpeg|png|webp|pdf|gif|mp4|webm|mp3|wav|m4a|svg|csv|json|xlsx)\b/,
    )?.[1];
    const expectedKind =
      requestedFormat &&
      (
        {
          jpg: "image",
          jpeg: "image",
          png: "image",
          webp: "image",
          pdf: "pdf",
          gif: "gif",
          mp4: "video",
          webm: "video",
          mp3: "audio",
          wav: "audio",
          m4a: "audio",
          svg: "svg",
          csv: "csv",
          json: "json",
          xlsx: "xlsx",
        } as Record<string, string>
      )[requestedFormat];
    // PDF/A retains its PDF type; format conversions must not silently keep an incompatible media kind.
    const finalKind = parsed.reduce((input, s) => outputKind(s, input), kind);
    if (expectedKind && finalKind === "unknown")
      throw new UnclearIntent(
        "Attach the source file or specify its type so Verto can select the right conversion.",
      );
    if (expectedKind && finalKind !== expectedKind)
      throw new UnclearIntent(
        "The requested output format is incompatible with the available tool. Choose a supported conversion.",
      );
    for (const item of parsed) {
      checkPlanSettings(item);
      steps.push(item);
      kind = outputKind(item, kind);
    }
  }
  check(steps.length <= 12, "You can add up to 12 steps.");
  return steps;
}

export async function plan(
  query: string,
  files: File[],
  model: boolean,
  report: (label: string, steps: Step[]) => void = () => {},
  signal?: AbortSignal,
  kind?: string,
  current: Step[] = [],
  preferred: string[] = [],
): Promise<{ steps: Step[]; source: string }> {
  check(
    query.trim() && query.length <= 2000,
    "Describe a task in up to 2,000 characters.",
  );
  if (model) {
    if (containsPrivateInstruction(query))
      throw new UnclearIntent(
        "Enter private values in the tool editor. I can help choose the tool without those details.",
      );
    const api = (window as any).LanguageModel;
    check(api, "Local AI is unavailable. Turn it off to use quick commands.");
    report("Opening the on-device model…", []);
    const session = await api.create({ signal });
    try {
      signal?.throwIfAborted();
      const schema = catalog.map((t) => [t.id, t.label, planningFields(t)]);
      const instruction =
        "Plan a file operation. Return ONLY JSON array of {id,p} with string values in p. Use only these tools and parameter keys with defaults or choices: " +
        JSON.stringify(schema) +
        (preferred.length
          ? ". When ambiguous, prefer these tool IDs if compatible, but allow any tool: " +
            preferred.slice(0, 24).join(",")
          : "") +
        ". Return [] if impossible or ambiguous. Input types: " +
        files.map((f) => f.type).join(",") +
        ". Current input after earlier steps: " +
        (kind ?? "original files") +
        ". Existing workflow (do not repeat unchanged steps): " +
        JSON.stringify(
          current.map((s) => ({
            id: s.id,
            p: Object.fromEntries(
              Object.entries(s.p).filter(
                ([k]) =>
                  !privateField(s.id, k) && !/name|text|pattern/i.test(k),
              ),
            ),
          })),
        ) +
        ". Return just the requested operations to add or update, in order. Request: " +
        query;
      report("Matching your request to available tools…", []);
      let reply = "";
      if (session.promptStreaming) {
        const stream = session.promptStreaming(instruction, { signal });
        let emitted = 0;
        for await (const chunk of stream) {
          signal?.throwIfAborted();
          reply += chunk;
          check(reply.length <= 32000, "Plan too long.");
          const partial = completeSteps(reply);
          if (partial.length > emitted) {
            emitted = partial.length;
            report("Preparing your steps…", partial);
          }
        }
      } else reply = await session.prompt(instruction, { signal });

      const data = JSON.parse(reply.replace(/^```(?:json)?|\s*```$/g, ""));
      check(
        Array.isArray(data) && data.length > 0 && data.length <= 12,
        "Could not plan this request.",
      );
      return {
        steps: validatePlan(data),
        source: "On-device AI",
      };
    } finally {
      session.destroy();
    }
  }
  const steps = localPlan(query, files, kind, preferred);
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
      steps.push(...validatePlan([item]));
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
    "Chrome’s local model uses instructions, file types and current tool settings on this device.",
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
  proposal?: { steps: Step[]; source: string };
};
// Suggestions are previews. Only build the proposed workflow after confirmation.
export function clarify(
  query: string,
  files: File[],
  failure: unknown,
  preferred: string[] = [],
): Clarification {
  const error = failure instanceof Error ? failure.message : String(failure);
  const q = normalize(query).toLowerCase();
  const file = files[0];
  const image = !file || ["image", "svg"].includes(fileKind(file));
  if (!q.trim() || q.length > 2000) return { reason: error };
  if (failure instanceof PngSizeLimit && image) {
    return {
      reason: error,
      suggestion: query.replace(/\bpng\b/gi, "JPG"),
    };
  }
  if (!(failure instanceof UnmatchedTask)) return { reason: error };
  if (/\d/.test(q)) return { reason: error };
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
  const best = preferred.find((id) => matches.some((t) => t.id === id));
  if (best && matches.length > 1)
    return {
      reason: "This tool in your suite might fit. Use it?",
      suggestion: catalog.find((t) => t.id === best)!.label,
    };
  if (matches.length === 1)
    return {
      reason: "I found one matching tool. Check that it covers your request.",
      suggestion: matches[0].label,
    };
  return { reason: error };
}
