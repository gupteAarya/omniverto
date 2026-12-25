import {
  collection,
  field as f,
  check,
  count,
  lines,
  escapeMarkup as esc,
  pretty,
  unique,
} from "./core";
const { tools, add } = collection(
  "Developer",
  "developer",
  "text json js css html md svg xml srt",
  "Hello, world! 🌍",
);
export default tools;
const utf = (s: string) => new TextEncoder().encode(s);
const decode = (a: number[]) =>
  new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(a));
const json = '{"name":"Ada","team":{"name":"Design"},"tasks":[1,2]}';
const list = '[{"id":2,"name":"Alan"},{"id":1,"name":"Ada"}]';
const url =
  "https://example.org/notes?q=hello+world&lang=en&utm_source=test#ideas";
function web(s: string) {
  const u = new URL(s.trim());
  check(/^https?:$/.test(u.protocol), "Use an HTTP or HTTPS URL.");
  return u;
}
function dict(v: unknown): Record<string, unknown> {
  check(
    v && typeof v === "object" && !Array.isArray(v),
    "Expected a JSON object.",
  );
  return v as Record<string, unknown>;
}
function records(s: string) {
  const a = JSON.parse(s);
  check(Array.isArray(a), "Enter a JSON array of objects.");
  return a.map(dict);
}
function mapTree(v: unknown, depth = 0): unknown {
  check(depth < 60, "Use shallower JSON.");
  return Array.isArray(v)
    ? v.map((x) => mapTree(x, depth + 1))
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, x]) => [k, mapTree(x, depth + 1)]),
        )
      : v;
}
add(
  "base64Text",
  "Base64 text codec",
  "Encode or decode UTF-8 text.",
  (s, p) =>
    p.mode === "Encode"
      ? btoa(Array.from(utf(s), (n) => String.fromCharCode(n)).join(""))
      : decode(Array.from(atob(s), (c) => c.charCodeAt(0))),
  [f("mode", "Operation", "Encode", "Decode")],
);
for (const [id, name, base, len] of [
  ["hexBytes", "Hexadecimal", 16, 2],
  ["binaryBytes", "Binary", 2, 8],
  ["decimalBytes", "Decimal", 10, 3],
] as const)
  add(
    id,
    name + " byte converter",
    "Convert between UTF-8 and space-separated " +
      name.toLowerCase() +
      " bytes.",
    (s, p) =>
      p.mode === "Encode"
        ? Array.from(utf(s), (v) => v.toString(base).padStart(len, "0")).join(
            " ",
          )
        : decode(
            s
              .trim()
              .split(/\s+/)
              .map((x) => {
                const n = parseInt(x, base);
                check(
                  n >= 0 &&
                    n <= 255 &&
                    n.toString(base) ===
                      x.toLowerCase().replace(/^0+(?=.)/, ""),
                  "Invalid byte.",
                );
                return n;
              }),
          ),
    [f("mode", "Operation", "Encode", "Decode")],
  );
add(
  "codePoints",
  "Unicode code points",
  "Show the U+ value of each character.",
  (s) =>
    Array.from(
      s,
      (c) =>
        "U+" +
        c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0") +
        "  " +
        c,
    ).join("\n"),
);
add(
  "byteCount",
  "UTF-8 byte counter",
  "Compare encoded bytes with UTF-16 length.",
  (s) => "UTF-8 bytes: " + utf(s).length + "\nUTF-16 units: " + s.length,
);
add(
  "stringLiteral",
  "JSON string escape",
  "Quote text safely or decode a quoted string.",
  (s, p) => {
    if (p.mode === "Quote") return JSON.stringify(s);
    const x = JSON.parse(s);
    check(typeof x === "string", "Enter a JSON string.");
    return x;
  },
  [f("mode", "Operation", "Quote", "Unquote")],
);
add(
  "escapeHTML",
  "HTML entity encoder",
  "Escape reserved characters in HTML text.",
  esc,
  [],
  "text",
  '<p title="One">A & B</p>',
);
add(
  "escapeRegex",
  "Regex literal escape",
  "Make punctuation literal in a regular expression.",
  (s) => s.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"),
  [],
  "text",
  "total (USD) + tax?",
);
add(
  "slugify",
  "URL slug maker",
  "Turn each title into a lowercase URL segment.",
  (s) =>
    lines(s)
      .map((x) =>
        x
          .normalize("NFKD")
          .replace(/\p{M}/gu, "")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, "-")
          .replace(/^-|-$/g, ""),
      )
      .join("\n"),
);
add(
  "identifier",
  "Variable name converter",
  "Convert names to camel, snake, Pascal or constant case.",
  (s, p) =>
    lines(s)
      .map((x) => {
        const a =
          x
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .toLowerCase()
            .match(/[a-z0-9]+/g) ?? [];
        const y =
          p.kind === "snake_case"
            ? a.join("_")
            : p.kind === "CONSTANT_CASE"
              ? a.join("_").toUpperCase()
              : a
                  .map((w, i) =>
                    i || p.kind === "PascalCase"
                      ? w[0].toUpperCase() + w.slice(1)
                      : w,
                  )
                  .join("");
        return y.replace(/^\d/, "_$&");
      })
      .join("\n"),
  [
    f(
      "kind",
      "Convention",
      "camelCase",
      "snake_case",
      "PascalCase",
      "CONSTANT_CASE",
    ),
  ],
);
add(
  "inspectUrl",
  "URL inspector",
  "Separate host, protocol, path, query pairs and fragment.",
  (s) => {
    const u = web(s);
    return pretty({
      protocol: u.protocol,
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams],
      fragment: u.hash,
    });
  },
  [],
  "json",
  url,
);
add(
  "cleanUrl",
  "Tracking parameter remover",
  "Remove common marketing parameters from links.",
  (s) =>
    lines(s)
      .filter(Boolean)
      .map((x) => {
        const u = web(x);
        for (const k of [...u.searchParams.keys()])
          if (/^(utm_|fbclid$|gclid$|msclkid$|mc_[ce]id$)/i.test(k))
            u.searchParams.delete(k);
        return u.href;
      })
      .join("\n"),
  [],
  "text",
  url,
);
add(
  "campaign",
  "Campaign URL builder",
  "Set source, medium and campaign tags.",
  (s, p) => {
    const u = web(s);
    for (const k of ["source", "medium", "campaign"])
      u.searchParams.set("utm_" + k, p[k]);
    return u.href;
  },
  [
    f("source", "Source", "newsletter"),
    f("medium", "Medium", "email"),
    f("campaign", "Campaign", "launch"),
  ],
  "text",
  url,
);
add(
  "resolveUrl",
  "Relative URL resolver",
  "Resolve links against a base address.",
  (s, p) =>
    lines(s)
      .map((x) => web(new URL(x, web(p.base)).href).href)
      .join("\n"),
  [f("base", "Base URL", "https://example.org/docs/")],
  "text",
  "../about\nintro.html",
);
add(
  "queryJson",
  "Query string to JSON",
  "Preserve repeated parameters as arrays.",
  (s) => {
    const q = new URLSearchParams(s.trim());
    const values = new Map<string, string[]>();
    for (const [k, v] of q) {
      if (!values.has(k)) values.set(k, []);
      values.get(k)!.push(v);
    }
    return pretty(
      Object.fromEntries(
        [...values].map(([k, items]) => [
          k,
          items.length > 1 ? items : items[0],
        ]),
      ),
    );
  },
  [],
  "json",
  "?q=notes&tag=red&tag=blue",
);
add(
  "jsonQuery",
  "JSON to query string",
  "Encode a flat object with optional arrays.",
  (s) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(dict(JSON.parse(s))))
      for (const x of Array.isArray(v) ? v : [v]) {
        check(typeof x !== "object", "Use strings, numbers or booleans.");
        q.append(k, String(x));
      }
    return q.toString();
  },
  [],
  "text",
  '{"name":"A & B","page":2}',
);
add(
  "urlListXml",
  "XML sitemap maker",
  "Build a sitemap from one absolute URL per line.",
  (s) =>
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    unique(lines(s).filter(Boolean))
      .map((x) => "<url><loc>" + esc(web(x).href) + "</loc></url>")
      .join("\n") +
    "\n</urlset>",
  [],
  "xml",
  url,
);
add(
  "htmlLinks",
  "HTML link list",
  "Create a safe HTML list from web addresses.",
  (s) =>
    "<ul>\n" +
    lines(s)
      .filter(Boolean)
      .map(
        (x) => '<li><a href="' + esc(web(x).href) + '">' + esc(x) + "</a></li>",
      )
      .join("\n") +
    "\n</ul>",
  [],
  "html",
  url,
);
add(
  "markdownLinks",
  "Markdown link inventory",
  "Extract inline Markdown link titles and destinations.",
  (s) =>
    Array.from(
      s.matchAll(/\[([^\]\n]+)\]\(([^)\n]+)\)/g),
      (m) => m[1] + "\t" + m[2],
    ).join("\n"),
  [],
  "text",
  "Visit [our site](https://example.org)",
);
add(
  "jsonKeySort",
  "Sort JSON keys",
  "Alphabetise keys recursively while preserving arrays.",
  (s) => pretty(mapTree(JSON.parse(s))),
  [],
  "json",
  json,
);
add(
  "jsonPointer",
  "JSON pointer lookup",
  "Select a value by its slash-separated path.",
  (s, p) => {
    let v = JSON.parse(s);
    check(p.path.startsWith("/"), "Start the path with /.");
    for (const k of p.path
      .slice(1)
      .split("/")
      .map((x) => x.replaceAll("~1", "/").replaceAll("~0", "~"))) {
      check(
        v && typeof v === "object" && Object.hasOwn(v, k),
        "Path not found.",
      );
      v = v[k];
    }
    return pretty(v);
  },
  [f("path", "Pointer", "/team/name")],
  "json",
  json,
);
add(
  "jsonFlatten",
  "Flatten JSON",
  "List leaf values by escaped JSON pointer.",
  (s) => {
    const out: Record<string, unknown> = Object.create(null);
    function walk(x: unknown, path: string, d: number) {
      check(d < 60 && path.length < 2048, "Use smaller paths.");
      if (x && typeof x === "object" && Object.keys(x).length)
        for (const [k, v] of Object.entries(x))
          walk(
            v,
            path + "/" + k.replaceAll("~", "~0").replaceAll("/", "~1"),
            d + 1,
          );
      else out[path] = x;
    }
    walk(JSON.parse(s), "", 0);
    return pretty(out);
  },
  [],
  "json",
  json,
);
add(
  "jsonKeys",
  "List JSON keys",
  "Find top-level keys across one object or a list.",
  (s) => {
    const v = JSON.parse(s);
    return unique(
      (Array.isArray(v) ? v : [v]).flatMap((x) => Object.keys(dict(x))),
    ).join("\n");
  },
  [],
  "text",
  json,
);
add(
  "jsonTypes",
  "JSON to TypeScript",
  "Derive an inline TypeScript type from sample data.",
  (s) => {
    function type(v: unknown, d = 0): string {
      check(d < 40, "Use shallower input.");
      if (v === null) return "null";
      if (Array.isArray(v))
        return (
          "Array<" +
          (unique(v.map((x) => type(x, d + 1))).join(" | ") || "unknown") +
          ">"
        );
      if (typeof v === "object")
        return (
          "{ " +
          Object.entries(v)
            .map(([k, x]) => JSON.stringify(k) + ": " + type(x, d + 1))
            .join("; ") +
          " }"
        );
      return typeof v;
    }
    return "type RecordShape = " + type(JSON.parse(s)) + ";";
  },
  [],
  "ts",
  json,
);
add(
  "jsonProject",
  "Select JSON fields",
  "Keep a comma-separated set of keys in each record.",
  (s, p) => {
    const keys = p.keys.split(",").map((x) => x.trim());
    return pretty(
      records(s).map((x) =>
        Object.fromEntries(Object.entries(x).filter(([k]) => keys.includes(k))),
      ),
    );
  },
  [f("keys", "Keys", "name")],
  "json",
  list,
);
add(
  "jsonSort",
  "Sort JSON records",
  "Reorder objects by a key with natural sorting.",
  (s, p) => {
    const a = records(s);
    check(
      a.every((x) => Object.hasOwn(x, p.key)),
      "Key missing from a record.",
    );
    const c = new Intl.Collator("en", { numeric: true });
    return pretty(
      a.sort((x, y) => c.compare(String(x[p.key]), String(y[p.key]))),
    );
  },
  [f("key", "Sort key", "id")],
  "json",
  list,
);
add(
  "jsonIndex",
  "Index JSON by key",
  "Build a lookup object using unique field values.",
  (s, p) => {
    const rows = records(s),
      keys = rows.map((x) => {
        const v = x[p.key];
        check(
          typeof v === "string" || typeof v === "number",
          "Use a text or numeric key.",
        );
        return String(v);
      });
    check(unique(keys).length === keys.length, "Choose a unique key.");
    return pretty(Object.fromEntries(rows.map((r, i) => [keys[i], r])));
  },
  [f("key", "Unique key", "id")],
  "json",
  list,
);
add(
  "jsonLines",
  "JSON to NDJSON",
  "Stream an array as one JSON value per line.",
  (s) => {
    const a = JSON.parse(s);
    check(Array.isArray(a), "Use a JSON array.");
    return a.map((x) => JSON.stringify(x)).join("\n");
  },
  [],
  "ndjson",
  list,
);
add(
  "parseNdjson",
  "NDJSON to JSON",
  "Collect newline-delimited records into an array.",
  (s) =>
    pretty(
      lines(s)
        .filter((x) => x.trim())
        .map((x) => JSON.parse(x)),
    ),
  [],
  "json",
  '{"item":1}\n{"item":2}',
);
add(
  "jsonRemoveNull",
  "Remove null properties",
  "Strip null fields from JSON objects and preserve array positions.",
  (s) =>
    JSON.stringify(
      JSON.parse(s),
      function (k, v) {
        return k && v === null && !Array.isArray(this) ? undefined : v;
      },
      2,
    ),
  [],
  "json",
  '{"name":"Ada","alias":null}',
);
add(
  "jsonStringList",
  "Lines to JSON array",
  "Encode each line as a JSON string.",
  (s) => pretty(lines(s)),
  [],
  "json",
  "One\nTwo\nThree",
);
add(
  "dotenv",
  "Environment file to JSON",
  "Read literal KEY=value lines without expanding variables.",
  (s) =>
    pretty(
      Object.fromEntries(
        lines(s)
          .filter((x) => x.trim() && !x.trim().startsWith("#"))
          .map((x) => {
            const m = x.match(/^\s*([a-z_]\w*)\s*=\s*(.*?)\s*$/i);
            check(m, "Use a KEY=value pair per line.");
            return [m[1], m[2].replace(/^(["'])(.*)\1$/, "$2")];
          }),
      ),
    ),
  [],
  "json",
  "MODE=demo\nPORT=3000",
);
add(
  "cssTokens",
  "CSS variables from JSON",
  "Convert a flat token map into CSS properties.",
  (s) =>
    ":root {\n" +
    Object.entries(dict(JSON.parse(s)))
      .map(([k, x]) => {
        check(
          /^[\w-]+$/.test(k) && /^[#\w.,% -]+$/.test(String(x)),
          "Use simple CSS values.",
        );
        return "  --" + k + ": " + x + ";";
      })
      .join("\n") +
    "\n}",
  [],
  "css",
  '{"paper":"#ffffff","gap":"12px"}',
);
add(
  "colorTokens",
  "CSS colour inventory",
  "List unique hexadecimal colours in a stylesheet.",
  (s) =>
    unique(
      (
        s.match(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b/gi) ?? []
      ).map((x) => x.toUpperCase()),
    ).join("\n"),
  [],
  "text",
  "p{color:#abc;background:#ffeedd}",
);
add(
  "robots",
  "Robots file maker",
  "Make a crawler exclusion list from paths.",
  (s) =>
    "User-agent: *\n" +
    lines(s)
      .filter(Boolean)
      .map((x) => {
        check(
          x.startsWith("/") && !x.includes("\r"),
          "Start each path with /.",
        );
        return "Disallow: " + x;
      })
      .join("\n"),
  [],
  "text",
  "/drafts/\n/print/",
);
add(
  "gitIgnore",
  "Git ignore list",
  "Make ignore rules from file extensions.",
  (s) =>
    unique(
      s
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((x) => {
          check(/^\.?[\w-]+$/.test(x), "Enter extensions only.");
          return "*." + x.replace(/^\./, "");
        }),
    ).join("\n"),
  [],
  "text",
  "log, tmp, bak",
);
add(
  "numberBase",
  "Number base converter",
  "Convert large positive integers between bases 2 through 36.",
  (s, p) => {
    const base = count(p.base, 36, 2);
    check(s.trim().length < 4096, "Use at most 4095 digits.");
    let n = 0n;
    for (const x of s.trim()) {
      const d = parseInt(x, 36);
      check(d < base, "Digit outside the input base.");
      n = n * BigInt(base) + BigInt(d);
    }
    return n.toString(count(p.target, 36, 2));
  },
  [f("base", "From base", 10), f("target", "To base", 16)],
  "text",
  "65535",
);
add(
  "semver",
  "Semantic version inspector",
  "Separate release numbers, prerelease and build metadata.",
  (s) => {
    const m = s
      .trim()
      .match(
        /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+([\w.-]+))?$/,
      );
    check(
      m &&
        ![m[4], m[5]].some((x) =>
          x?.split(".").some((k) => !k || k.includes("_")),
        ) &&
        !m[4]?.split(".").some((k) => /^0\d+$/.test(k)),
      "Use a semantic version such as 1.2.3-beta.1.",
    );
    return pretty({
      major: m[1],
      minor: m[2],
      patch: m[3],
      prerelease: m[4],
      build: m[5],
    });
  },
  [],
  "json",
  "1.2.3-beta.1+demo",
);
add(
  "cssRem",
  "CSS pixel and rem converter",
  "Convert a CSS length using a root font size.",
  (s, p) => {
    const v = Number(s);
    check(Number.isFinite(v), "Enter a numeric length.");
    const root = count(p.root, 512);
    return p.unit === "px" ? v / root + "rem" : v * root + "px";
  },
  [f("unit", "From", "px", "rem"), f("root", "Root size in pixels", 16)],
  "text",
  "24",
);

// Keep file-based suggestions specific. Pasting remains available on each tool.
for (const t of tools) {
  if (
    (t.id.startsWith("json") && t.id !== "jsonStringList") ||
    t.id === "cssTokens"
  )
    t.inputs = ["text", "json"];
  if (t.id === "markdownLinks") t.inputs = ["text", "md"];
  if (
    [
      "inspectUrl",
      "campaign",
      "resolveUrl",
      "cleanUrl",
      "queryJson",
      "urlListXml",
      "htmlLinks",
      "dotenv",
      "parseNdjson",
    ].includes(t.id)
  )
    t.inputs = ["text"];
}
