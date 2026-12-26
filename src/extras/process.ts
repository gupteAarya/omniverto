import type { Specialty } from "../suite-catalog";
import type { Params } from "../tools";
import { canvas, check, read, num, encode } from "../image";
import { supportsInput, fileKind } from "../workflow";

const path = (f: File) => f.webkitRelativePath || f.name;
export const rank = (files: File[]) =>
  files.slice().sort((a, b) => b.size - a.size);
export const total = (files: File[]) => files.reduce((n, f) => n + f.size, 0);
export function tree(files: File[], style: string) {
  type Node = Map<string, Node>;
  const root: Node = new Map();
  for (const f of files) {
    let node = root;
    for (const name of path(f).split("/")) {
      if (!node.has(name)) node.set(name, new Map());
      node = node.get(name)!;
    }
  }
  const rows: string[] = [];
  function visit(node: Node, prefix: string) {
    Array.from(node.keys())
      .sort((a, b) => a.localeCompare(b))
      .forEach((name, i) => {
        const next = node.get(name)!,
          last = i === node.size - 1,
          plain = style === "Indent";
        rows.push(
          prefix +
            (plain ? "" : last ? "└── " : "├── ") +
            name +
            (next.size ? "/" : ""),
        );
        visit(next, prefix + (plain ? "  " : last ? "    " : "│   "));
      });
  }
  visit(root, "");
  return rows.join("\n");
}
const report = (s: string, name: string) =>
  new File([s], name + ".csv", { type: "text/csv" });
export function selected(value: string, i: number) {
  return (
    value === "all" || (value !== "" && value.split(",").includes(String(i)))
  );
}
export async function zipEntries(file: File, extract?: string) {
  const { ZipReader, BlobReader } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(file));
  const list: { path: string; size: number }[] = [],
    out: File[] = [];
  let size = 0,
    entries = 0;
  try {
    for await (const item of reader.getEntriesGenerator()) {
      check(++entries <= 200, "Open a ZIP with up to 200 entries.");
      const path = item.filename.replaceAll("\\", "/");
      check(
        !path.startsWith("/") &&
          !path.split("/").includes("..") &&
          !/[\x00-\x1f]/.test(path),
        "Unsafe ZIP path.",
      );
      if (item.directory) continue;
      check(!item.encrypted, "Use a ZIP without a password.");
      const index = list.length;
      list.push({ path, size: item.uncompressedSize });
      if (extract === undefined || !selected(extract, index)) continue;
      size += item.uncompressedSize;
      check(size <= 60000000, "Select up to 60 MB of files.");
      // zip.js progress counts compressed input. Limit actual decompressed bytes at the sink.
      let written = 0;
      const chunks: Blob[] = [];
      await item.getData(
        new WritableStream<Uint8Array>({
          write(chunk) {
            written += chunk.byteLength;
            check(written <= item.uncompressedSize, "Invalid ZIP entry size.");
            chunks.push(new Blob([new Uint8Array(chunk)]));
          },
        }),
        { checkSignature: true },
      );
      check(written === item.uncompressedSize, "Incomplete entry.");
      const name = path.split("/").pop()!;
      const type = /\.(txt|md|csv|log|json|tsv)$/i.test(name)
        ? "text/plain"
        : "";
      out.push(new File(chunks, name, { type }));
    }
    check(list.length, "No files in this ZIP.");
    return { list, out };
  } finally {
    await reader.close();
  }
}
export async function matched(file: File, p: Params) {
  const { openPdf } = await import("../pdf");
  const norm = (t: string) =>
    (p.match === "Ignore case" ? t.toLowerCase() : t)
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim();
  const term = norm(p.keyword);
  check(term, "Enter a keyword or phrase.");
  const task = await openPdf(file);
  const pages: number[] = [];
  try {
    const doc = await task.promise;
    check(doc.numPages <= 500, "Choose a PDF of up to 500 pages.");
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        content = await page.getTextContent();
      if (
        norm(
          content.items
            .map((t) => ("str" in t ? t.str + (t.hasEOL ? " " : "") : ""))
            .join(""),
        ).includes(term)
      )
        pages.push(i);
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
export async function quiet(f: File, p: Params) {
  const threshold = Number(p.db),
    minimum = Number(p.seconds);
  check(
    Number.isFinite(threshold) &&
      threshold >= -100 &&
      threshold <= -1 &&
      minimum >= 0.05 &&
      minimum <= 120,
    "Choose −100 to −1 dB and 0.05 to 120 seconds.",
  );
  const ctx = new AudioContext();
  const buffer = await ctx
    .decodeAudioData(await f.arrayBuffer())
    .finally(() => ctx.close());
  const { length, sampleRate: rate, numberOfChannels: channels } = buffer;
  check(
    length * channels <= 32000000,
    "Use a shorter audio clip (up to 32 million decoded samples).",
  );
  const pcm = Array.from({ length: channels }, (_, i) =>
    buffer.getChannelData(i),
  );
  const spans: { start: number; end: number }[] = [];
  const window = Math.round(rate * 0.01),
    limit = 10 ** (threshold / 20);
  let from = -1;
  for (let i = 0; i < length; i += window) {
    const end = Math.min(i + window, length);
    let peak = 0;
    for (const data of pcm)
      for (let j = i; j < end; j++) peak = Math.max(peak, Math.abs(data[j]));
    if (peak <= limit && from < 0) from = i;
    if ((peak > limit || end === length) && from >= 0) {
      const stop = peak > limit ? i : end;
      if (stop - from >= minimum * rate) spans.push({ start: from, end: stop });
      from = -1;
    }
  }
  check(
    spans.length <= 1000,
    "Too many pauses. Increase the minimum duration.",
  );
  return { pcm, length, rate, spans };
}
function wav(
  { pcm, length, rate, spans }: Awaited<ReturnType<typeof quiet>>,
  pick: string,
) {
  const cuts = spans.filter((_, i) => selected(pick, i)),
    channels = pcm.length;
  const frames = cuts.reduce((n, s) => n - s.end + s.start, length);
  check(
    frames > 0 && frames < length,
    "Select pauses to cut and keep some audio.",
  );
  const bytes = frames * channels * 2;
  const data = new DataView(new ArrayBuffer(bytes + 44));
  const tag = (at: number, s: string) =>
    Array.from(s).forEach((l, i) => data.setUint8(at + i, l.charCodeAt(0)));
  tag(0, "RIFF");
  data.setUint32(4, bytes + 36, true);
  tag(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, channels, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * channels * 2, true);
  data.setUint16(32, channels * 2, true);
  data.setUint16(34, 16, true);
  tag(36, "data");
  data.setUint32(40, bytes, true);
  let pos = 44,
    last = 0;
  for (const { start, end } of [...cuts, { start: length, end: length }]) {
    for (let i = last; i < start; i++)
      for (const a of pcm) {
        data.setInt16(
          pos,
          Math.round(Math.max(-1, Math.min(1, a[i])) * 32767),
          true,
        );
        pos += 2;
      }
    last = end;
  }
  return new File([data.buffer], "trimmed.wav", { type: "audio/wav" });
}
export async function beautify(file: File, p: Params) {
  const original = await read(file),
    { width: w, height: h } = original.canvas;
  const data = original.getImageData(0, 0, w, h).data;
  const tol = num(p.tolerance, 0, 255),
    pad = num(p.padding, 0, 1000);
  let left = w,
    right = -1,
    top = h,
    bottom = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = 4 * (y * w + x);
      if (
        Math.abs(data[k] - data[0]) > tol ||
        Math.abs(data[k + 1] - data[1]) > tol ||
        Math.abs(data[k + 2] - data[2]) > tol ||
        Math.abs(data[k + 3] - data[3]) > tol
      ) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
      }
    }
  if (right < left) {
    left = top = 0;
    right = w - 1;
    bottom = h - 1;
  }
  const a = right - left + 1,
    b = bottom - top + 1,
    c = canvas(a + pad * 2, b + pad * 2);
  const palette: Record<string, string[]> = {
    Sky: ["#c4edf8", "#94afff"],
    Lilac: ["#fad8eb", "#b6a3ff"],
    Peach: ["#ffe9af", "#ff9b91"],
    White: ["white", "white"],
    Ink: ["#272735", "#0d0e14"],
  };
  const bg = c.createLinearGradient(0, 0, c.canvas.width, c.canvas.height);
  palette[p.paper].forEach((v, i) => bg.addColorStop(i, v));
  c.fillStyle = bg;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.shadowColor = "#1e193859";
  c.shadowBlur = pad * 0.52;
  c.shadowOffsetY = pad * 0.18;
  c.drawImage(original.canvas, left, top, a, b, pad, pad, a, b);
  return new File(
    [await encode(c)],
    file.name.replace(/\.[^.]+$/, "") + "-framed.png",
    { type: "image/png" },
  );
}
export async function extraFiles(files: File[], tool: Specialty, p: Params) {
  const { id } = tool,
    f = files[0];
  check(
    f && files.every((x) => supportsInput(id, fileKind(x))),
    "Add compatible files first.",
  );
  if (id === "versions")
    return (await import("./versions")).makeVersions(files, p);
  if (id === "folderTree")
    return [
      new File([tree(files, p.style)], "folder-tree.txt", {
        type: "text/plain",
      }),
    ];
  if (id === "fileSizes") {
    const sum = total(files);
    return [
      report(
        [
          "File,Bytes,Percent",
          ...rank(files).map(
            (file) =>
              '"' +
              path(file)
                .replace(/^([=+@\-\s])/, "'$1")
                .replaceAll('"', '""') +
              '",' +
              file.size +
              "," +
              ((100 * file.size) / (sum || 1)).toFixed(2),
          ),
        ].join("\r\n"),
        "file-sizes",
      ),
    ];
  }
  if (id === "beautify") {
    const outputs = [];
    for (const file of files) outputs.push(await beautify(file, p));
    return outputs;
  }
  check(files.length === 1, "Choose one file at a time.");
  if (id === "zipExplorer") {
    const { out } = await zipEntries(f, p.values);
    check(out.length, "Select an entry to extract.");
    return out;
  }
  if (id === "silence") {
    const audio = await quiet(f, p);
    return p.mode === "Report"
      ? [
          report(
            [
              "Start (s),End (s),Duration (s)",
              ...audio.spans.map(({ start, end }) =>
                [start, end, end - start]
                  .map((n) => (n / audio.rate).toFixed(3))
                  .join(","),
              ),
            ].join("\n"),
            "silence",
          ),
        ]
      : [wav(audio, p.values)];
  }
  check(id === "pdfKeyword", "Unknown operation.");
  const hits = await matched(f, p);
  check(hits.length, "No matches. For scans, use Searchable PDF first.");
  const { PDFDocument } = await import("pdf-lib");
  const input = await PDFDocument.load(await f.arrayBuffer()),
    output = await PDFDocument.create();
  for (const page of await output.copyPages(
    input,
    hits.map((n) => n - 1),
  ))
    output.addPage(page);
  return [
    new File([new Uint8Array(await output.save())], "matching-pages.pdf", {
      type: "application/pdf",
    }),
  ];
}

export function bytes(n: number) {
  return n < 1000
    ? n + " B"
    : n < 1000000
      ? (n / 1000).toFixed(1) + " KB"
      : (n / 1000000).toFixed(2) + " MB";
}
