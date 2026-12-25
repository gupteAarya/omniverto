import { namedTool, type Step } from "./tools";
import { normalize } from "./workflow";

// Split only at action boundaries. Quoted watermark/QR text and numeric page
// lists must remain intact. Exact catalogue names are handled before splitting.
export function taskClauses(query: string) {
  const parts: string[] = [];
  let start = 0;
  const separators =
    /"[^"\n]*"|“[^”\n]*”|'[^'\n]*'|,?\s+(?:and then|then|and|&|\+)\s+|,\s*(?=[a-z])/gi;
  for (const match of query.matchAll(separators)) {
    if (/^["“']/.test(match[0])) continue;
    parts.push(query.slice(start, match.index).trim());
    start = match.index! + match[0].length;
  }
  parts.push(query.slice(start).trim());
  return parts;
}

export class UnclearIntent extends Error {
  constructor(
    message: string,
    readonly mayUseModel = false,
  ) {
    super(message);
  }
}

// Only a single unmatched command should receive a keyword-based suggestion.
export class UnmatchedTask extends UnclearIntent {}

export function exactTask(query: string) {
  // Match real tool names before applying shortcuts like "scale" → "resize".
  function lookup(q: string) {
    return (
      namedTool(q) ??
      namedTool(q.replace(/^(?:generate|make|create|use) (?:an? )?/, ""))
    );
  }
  const literal = query
    .trim()
    .toLowerCase()
    .replace(/[.!?]$/, "");
  const normalized = normalize(query)
    .toLowerCase()
    .replace(/[.!?]$/, "");
  return (
    lookup(literal) ?? (normalized === literal ? undefined : lookup(normalized))
  );
}

const subjects =
  "(?: (?:this|these|my|the|it|them|files?|photos?|pictures?|images?|videos?|audio|clips?|pdfs?|gifs?|svg|png|jpe?g|webp|everything))*";
const sizes = "\\d+(?:\\.\\d+)?(?:\\s*[-–]\\s*\\d+(?:\\.\\d+)?)?\\s*(?:kb|mb)";
const pixels =
  "\\d+(?:\\s*(?:px|pixels?))?(?:\\s*[x×]\\s*\\d+(?:\\s*(?:px|pixels?))?|\\s*(?:wide|width))?";
const formats =
  "(?:jpg|jpeg|png|webp|pdf(?:/a)?|gif|mp4|webm|mp3|wav|m4a|svg|pptx|powerpoint|csv|xlsx|excel|json|images?)";
const bound =
  "(?: (?:to|under|below|at|maximum|max|within|less than|no more than))* ";
const corePatterns = [
  new RegExp(`^(?:under|below|within) ${sizes}(?: each)?$`),
  new RegExp(`^resize${subjects}(?: to| at)? ${pixels}$`),
  new RegExp(`^crop${subjects}(?: to ${pixels})?$`),
  new RegExp(
    `^rotate${subjects} (?:by )?(?:90|180|270)(?: degrees?|°)?(?: clockwise)?$`,
  ),
  new RegExp(
    `^compress${subjects}(?: (?:to|as) ${formats})?${bound}${sizes}(?: each)?$`,
  ),
  new RegExp(`^compress${subjects}$`),
  new RegExp(
    `^(?:${formats}${subjects}|(?:convert|turn|save|export)(?: from)?${subjects} (?:to|into|as) ${formats})(?:${bound}${sizes}(?: each)?)?$`,
  ),
  new RegExp(
    `^(?:add )?(?:zip|archive|merge|combine|join)${subjects}(?: together)?$`,
  ),
  /^split(?: this| the)? pdf(?:s)?(?: (?:into|extract))?(?: pages? [\d,\s-]+)?$/,
  /^rename(?: them| files)?(?: to| as)?\s+["']?[\w{}-]+["']?$/,
  /^(?:add )?(?:a )?(?:watermark|stamp)(?: (?:this|image|pdf|photo))?$/,
  /^(?:add )?(?:a )?(?:watermark|stamp)(?: (?:saying|with|it|text|of))*\s+(?:"[^"]+"|“[^”]+”|'[^']+')(?: (?:at |in )?(?:top left|top right|bottom left|bottom right|center|centre))?$/,
  /^(?:extract|pull|take) (?:the )?(?:audio|sound)(?: (?:to|as) (?:mp3|wav|m4a))?$/,
  /^(?:remove (?:the )?(?:background|metadata|sound|audio)|mute(?: this| the)?(?: video)?|extract (?:the )?(?:frames|text)(?: from (?:this |the )?(?:pdf|image|video|gif))?|ocr)$/,
  /^(?:trim|cut|clip)(?: (?:this|my|the|video|audio|clip|it))*(?: (?:from )?\d+(?:\.\d+)?\s*(?:s|seconds?)?\s*(?:to|[-–])\s*\d+(?:\.\d+)?\s*(?:s|seconds?)?| (?:to the )?first \d+(?:\.\d+)?\s*(?:s|seconds?))?$/,
  /^(?:flip|mirror)(?: (?:image|photo|it))?(?: (?:horizontal|vertical)(?:ly)?)?$/,
  /^(?:make|generate|create) (?:a )?qr(?: code)? (?:for |of )?.+$/,
  /^(?:make|create) (?:this |a )?pdf searchable$|^(?:change|set)(?: to)? \d+ dpi$|^invert (?:the )?colou?rs?$/,
  /^(?:make|create) (?:a )?password-protected zip$|^fade (?:in|out) over \d+(?:\.\d+)? seconds?$/,
  /^(?:minify) (?:this |my )?(?:css|js|javascript|html)$/,
];

export function isKnownClause(query: string) {
  return (
    !!exactTask(query) ||
    corePatterns.some((pattern) =>
      pattern.test(
        normalize(query)
          .toLowerCase()
          .replace(/[.!?]$/, ""),
      ),
    )
  );
}

// Requests containing secrets or pasted data should be entered in local tool
// controls. Never forward these to a model fallback or optional remote planner.
export function containsPrivateInstruction(query: string) {
  return /\b(?:password|passphrase|wi-?fi|ssid|invoice|contact card|vcard|email|phone number|private key|api key|token|credit card)\b|https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|[{[]\s*"/i.test(
    query,
  );
}

export function requireRecognizedClause(
  query: string,
  steps: Step[],
  single: boolean,
) {
  if (!isKnownClause(query) || !steps.length) {
    if (!single)
      throw new UnclearIntent(
        `I couldn't identify every step. Clarify “${query}” before I build the plan.`,
      );
    throw new UnmatchedTask(
      "I couldn't match that entire request to supported tools. Describe the operation or choose a tool.",
      !containsPrivateInstruction(query) &&
        !/^(?:resize|rotate|compress|convert|trim|split|merge|rename|crop|zip|send|email|upload|publish|translate|generate image|what|who|when|where)\b/i.test(
          normalize(query),
        ),
    );
  }
}
