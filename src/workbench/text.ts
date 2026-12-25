import {
  collection,
  field as f,
  check,
  count,
  lines,
  unique,
  escapeMarkup,
} from "./core";
const { tools, add } = collection(
  "Text",
  "student",
  "text md srt",
  "A river flows. A river turns!\n\n  The sun rises.\nA river flows.\nThe sun rises.",
);
export default tools;
const words = (s: string) =>
  s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? [];
const sentences = (s: string) =>
  Array.from(
    new Intl.Segmenter("en", { granularity: "sentence" }).segment(s),
    (v) => v.segment.trim(),
  ).filter(Boolean);
const graphemes = (s: string) =>
  Array.from(new Intl.Segmenter("en").segment(s), (v) => v.segment);
const entries = (s: string) =>
  lines(s)
    .map((x) => x.trim())
    .filter(Boolean);
const freq = (a: string[]) => {
  const m = new Map<string, number>();
  for (const x of a) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([x, n]) => n + "\t" + x)
    .join("\n");
};
add(
  "textStats",
  "Word and character count",
  "Count words, visible characters, lines and sentences.",
  (s) =>
    `Words: ${words(s).length}\nCharacters: ${graphemes(s).length}\nLines: ${lines(s).length}\nSentences: ${sentences(s).length}`,
);
add(
  "wordFrequency",
  "Word frequency",
  "Rank words by how often they occur.",
  (s) => freq(words(s.toLowerCase())),
);
add(
  "letterFrequency",
  "Letter frequency",
  "Count letters across writing systems.",
  (s) => freq(s.toLowerCase().match(/\p{L}/gu) ?? []),
);
add(
  "phraseFrequency",
  "Repeated phrases",
  "Rank consecutive groups of words.",
  (s, p) => {
    const a = words(s.toLowerCase()),
      n = count(p.span, 10, 2);
    check(a.length >= n, "Add more words.");
    return freq(a.slice(n - 1).map((_, i) => a.slice(i, i + n).join(" ")));
  },
  [f("span", "Words per phrase", 2)],
);
add(
  "readingTime",
  "Reading time",
  "Estimate reading and speaking time at your own pace.",
  (s, p) => {
    const n = words(s).length;
    return ["reading", "speaking"]
      .map(
        (k) => k + " · " + Math.ceil((n * 60) / count(p[k], 2000)) + " seconds",
      )
      .join("\n");
  },
  [
    f("reading", "Reading words per minute", 240),
    f("speaking", "Speaking words per minute", 135),
  ],
);
add(
  "sentenceLengths",
  "Sentence length report",
  "Find long sentences by word count.",
  (s) =>
    sentences(s)
      .map((x) => [words(x).length, x] as const)
      .sort((a, b) => b[0] - a[0])
      .map(([n, x]) => n + " · " + x)
      .join("\n"),
);
add(
  "longWords",
  "Long word finder",
  "List unique words over a chosen length.",
  (s, p) =>
    unique(
      words(s).filter((w) => Array.from(w).length >= count(p.length, 100)),
    ).join("\n"),
  [f("length", "Minimum letters", 5)],
);
add(
  "initials",
  "Name initials",
  "Make initials for each line of names.",
  (s) =>
    entries(s)
      .map((x) =>
        words(x)
          .map((w) => Array.from(w)[0])
          .join("")
          .toUpperCase(),
      )
      .join("\n"),
  [],
  "text",
  "Aarya Gupte\nMarie Curie",
);
add(
  "textCase",
  "Change text case",
  "Change capitalisation across a document.",
  (s, p) =>
    p.style === "Uppercase"
      ? s.toUpperCase()
      : p.style === "Lowercase"
        ? s.toLowerCase()
        : s
            .toLowerCase()
            .replace(/(^|[^\p{L}’'])\p{L}/gu, (x) => x.toUpperCase()),
  [f("style", "Case", "Title", "Uppercase", "Lowercase")],
);
add(
  "diacritics",
  "Remove accents",
  "Remove combining marks from decomposed text.",
  (s) => s.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC"),
  [],
  "text",
  "Café à Montréal",
);
add(
  "unicodeNormalize",
  "Normalise Unicode",
  "Standardise equivalent Unicode sequences.",
  (s, p) => s.normalize(p.form),
  [f("form", "Normal form", "NFC", "NFD", "NFKC", "NFKD")],
);
add(
  "plainQuotes",
  "Straighten quotes",
  "Replace curly quotations with plain keyboard characters.",
  (s) => s.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'"),
  [],
  "text",
  "“It’s ready,” she said.",
);
add(
  "stripInvisible",
  "Remove invisible characters",
  "Remove common zero-width spaces, soft hyphens and direction marks.",
  (s) =>
    s.replace(/[\u00AD\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ""),
  [],
  "text",
  "one\u200btwo",
);
add(
  "removeEmoji",
  "Remove emoji",
  "Remove emoji clusters and flags.",
  (s) =>
    graphemes(s)
      .filter(
        (x) =>
          !/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(x),
      )
      .join(""),
  [],
  "text",
  "Hello 👋🏽 world 🌍",
);
add(
  "stripPunctuation",
  "Remove punctuation",
  "Keep letters, spaces, symbols and numbers.",
  (s) => s.replace(/\p{P}/gu, ""),
);
add(
  "numbersOnly",
  "Extract numbers",
  "Pull signed decimal numbers into a column.",
  (s) => (s.match(/[+-]?\d+(?:\.\d+)?/g) ?? []).join("\n"),
  [],
  "text",
  "High 27.5°C, low -3°C",
);
add(
  "cleanSpace",
  "Clean whitespace",
  "Trim lines and collapse runs of horizontal spaces.",
  (s) =>
    lines(s)
      .map((x) => x.trim().replace(/\s+/g, " "))
      .join("\n"),
);
add(
  "expandTabs",
  "Tabs to spaces",
  "Expand each tab into a fixed number of spaces.",
  (s, p) => s.replaceAll("\t", " ".repeat(count(p.size, 16))),
  [f("size", "Spaces per tab", 4)],
  "text",
  "a\tb\tc",
);
add(
  "emptyLines",
  "Remove blank lines",
  "Discard lines containing only whitespace.",
  (s) =>
    lines(s)
      .filter((x) => x.trim())
      .join("\n"),
);
add(
  "hardWrap",
  "Wrap text",
  "Break long paragraphs at word boundaries.",
  (s, p) => {
    const n = count(p.limit, 10000);
    return lines(s)
      .map((x) => {
        const rows = [""];
        for (const w of x.split(/\s+/)) {
          const i = rows.length - 1;
          if (rows[i] && rows[i].length + w.length + 1 > n) rows.push(w);
          else rows[i] += (rows[i] ? " " : "") + w;
        }
        return rows.join("\n");
      })
      .join("\n");
  },
  [f("limit", "Line length", 18)],
);
add(
  "unwrap",
  "Remove hard line breaks",
  "Join wrapped lines within each paragraph.",
  (s) => s.replace(/\r\n?/g, "\n").replace(/([^\n])\n(?!\n)/g, "$1 "),
);
add(
  "lineEnding",
  "Convert line endings",
  "Choose Unix or Windows line endings.",
  (s, p) => lines(s).join(p.system === "Windows" ? "\r\n" : "\n"),
  [f("system", "Line endings", "Windows", "Unix")],
);
add(
  "dehyphen",
  "Repair split words",
  "Join words split by a hyphen and line break.",
  (s) => s.replace(/(\p{L})-\r?\n[ \t]*(?=\p{L})/gu, "$1"),
  [],
  "text",
  "Inter-\nnational",
);
add(
  "dedupeLines",
  "Remove duplicate lines",
  "Keep the first occurrence of each line.",
  (s) => unique(lines(s)).join("\n"),
);
add(
  "repeatedLines",
  "Find duplicate lines",
  "Show only lines that appear more than once.",
  (s) => {
    const seen = new Set<string>();
    return unique(entries(s).filter((x) => seen.has(x) || !seen.add(x))).join(
      "\n",
    );
  },
);
add(
  "lineSort",
  "Sort lines",
  "Alphabetise a list or use natural number order.",
  (s, p) =>
    lines(s)
      .sort(new Intl.Collator("en", { numeric: p.order === "Natural" }).compare)
      .join("\n"),
  [f("order", "Order", "Natural", "Alphabetical")],
);
add("lineReverse", "Reverse line order", "Put the last line first.", (s) =>
  lines(s).reverse().join("\n"),
);
add(
  "lineNumbers",
  "Number lines",
  "Add consecutive numbers to a document.",
  (s, p) =>
    lines(s)
      .map((x, i) => count(p.first, 1000000, 0) + i + ". " + x)
      .join("\n"),
  [f("first", "Start at", 1)],
);
add(
  "stripBullets",
  "Remove list markers",
  "Turn numbered and bulleted lists into plain lines.",
  (s) => s.replace(/^[ \t]*(?:[-*•]|\d+[.)])[ \t]+/gm, ""),
  [],
  "text",
  "1. Pear\n2. Plum",
);
add(
  "pickLines",
  "Select line range",
  "Extract an inclusive range of lines.",
  (s, p) => {
    const a = lines(s),
      i = count(p.first, a.length);
    return a.slice(i - 1, count(p.last, a.length, i)).join("\n");
  },
  [f("first", "First line", 1), f("last", "Last line", 2)],
);
add(
  "nthLines",
  "Every nth line",
  "Sample an evenly spaced set of lines.",
  (s, p) =>
    lines(s)
      .filter((_, i) => i % count(p.interval) === 0)
      .join("\n"),
  [f("interval", "Interval", 2)],
);
add(
  "lineFilter",
  "Filter lines",
  "Keep or remove lines containing a literal phrase.",
  (s, p) =>
    lines(s)
      .filter((x) => x.includes(p.find) === (p.mode === "Keep"))
      .join("\n"),
  [f("find", "Contains", "river"), f("mode", "Action", "Keep", "Remove")],
);
add(
  "prefixLines",
  "Add text to each line",
  "Apply a shared prefix or suffix.",
  (s, p) => {
    const rows = lines(s);
    check(
      rows.length * p.tag.length < 8000000,
      "Use a shorter prefix or suffix.",
    );
    return rows
      .map((x) => (p.side === "Before" ? p.tag + x : x + p.tag))
      .join("\n");
  },
  [f("tag", "Text", "• "), f("side", "Position", "Before", "After")],
);
add(
  "literalReplace",
  "Find and replace",
  "Replace exact text without regular expressions.",
  (s, p) => {
    check(
      p.find && s.split(p.find).length * p.replacement.length < 4000000,
      "Use a shorter replacement.",
    );
    return s.split(p.find).join(p.replacement);
  },
  [f("find", "Find", "river"), f("replacement", "Replace with", "stream")],
);
add(
  "splitList",
  "Delimited list to lines",
  "Split plain text at a separator.",
  (s, p) =>
    s
      .split(p.separator)
      .map((x) => x.trim())
      .join("\n"),
  [f("separator", "Separator", ",")],
  "text",
  "Pear, apple, plum",
);
add(
  "joinList",
  "Join list items",
  "Combine nonempty lines with a separator.",
  (s, p) => {
    const rows = entries(s);
    check(
      rows.length * p.separator.length < 8000000,
      "Use a shorter separator.",
    );
    return rows.join(p.separator);
  },
  [f("separator", "Separator", ", ")],
);
add(
  "reverseText",
  "Reverse characters",
  "Reverse visible characters while preserving emoji clusters.",
  (s) => graphemes(s).reverse().join(""),
);
add(
  "truncateText",
  "Shorten text",
  "Trim to a character budget with an ellipsis.",
  (s, p) => {
    const a = graphemes(s),
      n = count(p.limit, 100000);
    return a.length > n ? a.slice(0, n - 1).join("") + "…" : s;
  },
  [f("limit", "Maximum characters", 24)],
);
add(
  "chunkText",
  "Split text into chunks",
  "Create character-limited blocks separated by blank lines.",
  (s, p) => {
    const n = count(p.size),
      a = graphemes(s),
      out = [];
    for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n).join(""));
    return out.join("\n\n");
  },
  [f("size", "Characters per block", 20)],
);
add(
  "sentenceList",
  "Split into sentences",
  "Place each sentence on a separate line.",
  (s) => sentences(s).join("\n"),
);
add(
  "wordList",
  "Vocabulary list",
  "Build a sorted list of distinct words.",
  (s) => unique(words(s.toLowerCase())).sort().join("\n"),
);
add(
  "acrostic",
  "First letters of lines",
  "Reveal the acrostic hidden in a list.",
  (s) =>
    entries(s)
      .map((x) => graphemes(x)[0])
      .join(""),
);
add(
  "extractEmails",
  "Extract email addresses",
  "Collect distinct email addresses from a document.",
  (s) =>
    unique(
      s.match(/(?<![\w.+-])[\w.+-]{1,64}@[\w.-]{1,253}\.[a-z]{2,63}\b/gi) ?? [],
    ).join("\n"),
  [],
  "text",
  "Write to hello@example.org",
);
add(
  "extractLinks",
  "Extract web links",
  "Collect distinct HTTP and HTTPS links from text.",
  (s) =>
    unique(
      (s.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((x) =>
        x.replace(/[.,;!?)]+$/, ""),
      ),
    ).join("\n"),
  [],
  "text",
  "Visit https://example.org.",
);
add(
  "hashtags",
  "Hashtag extractor",
  "List unique hashtags from captions.",
  (s) => unique(s.match(/#[\p{L}\p{N}_]+/gu) ?? []).join("\n"),
  [],
  "text",
  "#design #art #design",
);
add(
  "extractQuotes",
  "Extract quotations",
  "Collect double-quoted phrases from text.",
  (s) => Array.from(s.matchAll(/["“]([^"”\n]+)["”]/g), (m) => m[1]).join("\n"),
  [],
  "text",
  "She said “hello” and “welcome”.",
);
add(
  "markdownTasks",
  "Checklist maker",
  "Create a Markdown task list.",
  (s) =>
    entries(s)
      .map((x) => "- [ ] " + x)
      .join("\n"),
  [],
  "md",
);
add(
  "htmlParagraphs",
  "Text to HTML paragraphs",
  "Escape text and preserve paragraph breaks.",
  (s) =>
    s
      .split(/\r?\n\s*\n/)
      .map((x) => "<p>" + escapeMarkup(x).replace(/\r?\n/g, "<br>") + "</p>")
      .join("\n"),
  [],
  "html",
);
add(
  "outline",
  "Markdown outline",
  "Extract headings and show their hierarchy.",
  (s) =>
    Array.from(
      s.matchAll(/^(#{1,6})[ \t]+(.+)$/gm),
      (m) => "  ".repeat(m[1].length - 1) + m[2],
    ).join("\n"),
  [],
  "text",
  "# Introduction\n## Methods\n## Results",
);
add(
  "vtt",
  "SRT to WebVTT",
  "Prepare numbered subtitles for web playback.",
  (s) => {
    check(/\d\d:\d\d:\d\d,\d{3} -->/.test(s), "Use SRT timestamps.");
    return "WEBVTT\n\n" + s.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2");
  },
  [],
  "vtt",
  "1\n00:00:00,000 --> 00:00:01,500\nHello",
);
add(
  "transcript",
  "Subtitles to transcript",
  "Remove cue numbers and timing lines.",
  (s) =>
    lines(s)
      .filter((x) => x.trim() && !/^\d+$|-->|^WEBVTT/.test(x))
      .join(" "),
  [],
  "text",
  "1\n00:00:00,000 --> 00:00:01,500\nHello",
);
