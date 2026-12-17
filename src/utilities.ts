import { canvas, encode, check, num } from "./image";
import { output, json, stem, imageInfo } from "./export-helpers";
import type { Params } from "./tools";

async function digest(f: File, algorithm = "SHA-256") {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(algorithm, await f.arrayBuffer()),
  );
  return Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
}
async function protectedZip(files: File[], password: string) {
  const { ZipWriter, BlobWriter, BlobReader } = await import("@zip.js/zip.js");
  const zip = new ZipWriter(new BlobWriter("application/zip"), {
    password,
    encryptionStrength: 3,
    useWebWorkers: false,
  });
  const names = new Set<string>();
  for (const [i, f] of files.entries()) {
    const safe =
      f.name.replace(/[\\/:\x00-\x1f]/g, "_").replace(/^\.+$/, "file") ||
      "file";
    let name = safe,
      counter = 1;
    while (names.has(name.toLowerCase()))
      name = i + "-" + counter++ + "-" + safe;
    names.add(name.toLowerCase());
    await zip.add(name, new BlobReader(f));
  }
  return output(await zip.close(), "protected.zip");
}
async function info(f: File, full: boolean) {
  const { fileTypeFromBlob } = await import("file-type");
  const signature = await fileTypeFromBlob(f).catch(() => undefined);
  const data: Record<string, unknown> = {
    name: f.name,
    detected: signature?.ext ?? "unknown",
    mime: signature?.mime ?? "unknown",
    reported: f.type,
  };
  if (!signature && f.size < 5000000) {
    const t = await f.text();
    if (t && !t.includes("\0")) {
      data.detected = "text";
      data.mime = "text/plain";
      try {
        JSON.parse(t);
        data.detected = "json";
        data.mime = "application/json";
      } catch {
        if (/^\s*(?:<!DOCTYPE html|<html)/i.test(t)) {
          data.detected = "html";
          data.mime = "text/html";
        }
      }
    }
  }
  if (full) {
    data.bytes = f.size;
    data.modified = new Date(f.lastModified).toISOString();
    if (signature?.mime.startsWith("image/")) {
      data.metadata = await imageInfo(f);
      const bitmap = await createImageBitmap(f).catch(() => null);
      if (bitmap) {
        data.width = bitmap.width;
        data.height = bitmap.height;
        bitmap.close();
      }
    }
    if (signature?.ext === "pdf") {
      const doc = await (
        await import("pdf-lib")
      ).PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false });
      data.pages = doc.getPageCount();
      data.title = doc.getTitle();
      data.author = doc.getAuthor();
      data.subject = doc.getSubject();
      data.creator = doc.getCreator();
      data.created = doc.getCreationDate();
    }
    if (/^(video|audio)\//.test(signature?.mime ?? "")) {
      const [details] = await (
        await import("./transcode")
      ).transcode([f], "vInfo", {}, () => {});
      data.media = JSON.parse(await details.text());
    }
  }
  return data;
}
async function tables(f: File, id: string, p: Params) {
  const Papa = (await import("papaparse")).default;
  const name = stem(f);
  const csv = (rows: string[][]) =>
    output(
      Papa.unparse(rows, { escapeFormulae: true }),
      name + ".csv",
      "text/csv",
    );
  if (id === "excelCsv") {
    const { unzip } = await import("./engine");
    await unzip(f);
    const book = await (await import("read-excel-file/browser")).default(f);
    const sheet = book[num(p.sheet, 1, book.length) - 1];
    return csv(
      sheet.data.map((row) =>
        row.map((x) => (x instanceof Date ? x.toISOString() : String(x ?? ""))),
      ),
    );
  }
  check(f.size <= 10000000, "Use text tables up to 10 MB.");
  if (id === "jsonCsv") {
    const rows: unknown = JSON.parse(await f.text());
    check(
      Array.isArray(rows) &&
        rows.length &&
        rows.every((v) => v && typeof v === "object" && !Array.isArray(v)),
      "Choose a nonempty JSON array of objects.",
    );
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    check(
      keys.length && keys.length * rows.length <= 1000000,
      "Use 1 to 1,000,000 table cells.",
    );
    return csv([
      keys,
      ...rows.map((row) =>
        keys.map((k) =>
          !Object.hasOwn(row, k) || row[k] == null
            ? ""
            : typeof row[k] === "object"
              ? JSON.stringify(row[k])
              : String(row[k]),
        ),
      ),
    ]);
  }
  const parsed = Papa.parse<string[]>(await f.text(), { skipEmptyLines: true });
  const invalid = parsed.errors.find((e) => e.code !== "UndetectableDelimiter");
  check(
    !invalid && parsed.data.length,
    invalid?.message ?? "Choose a CSV with data.",
  );
  if (id === "csvExcel") {
    const { workbook } = await import("./workbook");
    return output(
      workbook(parsed.data),
      name + ".xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  }
  const [header, ...rows] = parsed.data;
  check(
    header.every((s) => s.trim()) &&
      new Set(header).size === header.length &&
      rows.every((row) => row.length === header.length),
    "Use unique headers and the same number of columns in every row.",
  );
  return json(
    rows.map((row) => Object.fromEntries(header.map((k, i) => [k, row[i]]))),
    name,
  );
}
async function printFile(f: File, id: string) {
  check(f.size < 2000000, "Use HTML or Markdown under 2 MB.");
  const raw = await f.text();
  const html =
    id === "mdPDF" ? await (await import("marked")).marked.parse(raw) : raw;
  const purify = (await import("dompurify")).default;
  // Keep formatting without executing user content, loading URLs or applying supplied CSS.
  const clean = purify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS:
      "article section header footer main div span p br h1 h2 h3 h4 h5 h6 hr strong b em i del u s sub sup pre code blockquote ul ol li table thead tbody tr th td a".split(
        " ",
      ),
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  check(clean && clean.textContent?.trim(), "No printable text found.");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;left:-2000px;top:0;width:794px;height:1123px;border:none;pointer-events:none";
  document.body.append(frame);
  try {
    const doc = frame.contentDocument!,
      body = doc.createElement("article");
    doc.body.style.margin = "0";
    doc.body.append(body);
    const css = doc.createElement("style");
    css.textContent =
      "article.print{margin:0;width:794px;box-sizing:border-box;padding:36px;color:#111;font:16px/1.5 sans-serif;overflow-wrap:anywhere}pre{white-space:pre-wrap}table{border-collapse:collapse;max-width:100%}td,th{padding:4px;border:1px solid #aaa}blockquote{border-left:3px solid #aaa;padding-left:12px}";
    doc.head.append(css);
    body.className = "print";
    body.append(clean);
    const height = Math.ceil(body.getBoundingClientRect().height);
    check(
      height <= 16000 && body.scrollWidth <= 794,
      "Split long documents or shorten wide tables.",
    );
    const shot = await (
      await import("html2canvas")
    ).default(body, {
      scale: 1,
      width: 794,
      height,
      logging: false,
      backgroundColor: "white",
    });
    if (id === "htmlImage")
      return output(await encode(shot.getContext("2d")!), stem(f) + ".png");
    const pdf = await (await import("pdf-lib")).PDFDocument.create();
    for (let y = 0; y < height; y += 1123) {
      const c = canvas(794, 1123);
      c.fillStyle = "white";
      c.fillRect(0, 0, 794, 1123);
      c.drawImage(shot, 0, -y);
      const img = await pdf.embedPng(await (await encode(c)).arrayBuffer());
      pdf.addPage([595, 842]).drawImage(img, { width: 595, height: 842 });
    }
    return output(await pdf.save(), stem(f) + ".pdf", "application/pdf");
  } finally {
    frame.remove();
  }
}
export async function utilities(files: File[], id: string, p: Params) {
  if (id === "secureZip") return [await protectedZip(files, p.password)];
  if (id === "duplicates") {
    check(files.length >= 2, "Choose at least two files.");
    const groups = new Map<
      string,
      { index: number; name: string; bytes: number }[]
    >();
    for (const [i, f] of files.entries()) {
      const key = await digest(f),
        values = groups.get(key) ?? [];
      values.push({ index: i + 1, name: f.name, bytes: f.size });
      groups.set(key, values);
    }
    return [
      json(
        {
          checked: files.length,
          duplicates: [...groups]
            .filter(([, v]) => v.length > 1)
            .map(([sha256, files]) => ({ sha256, files })),
        },
        "duplicates",
      ),
    ];
  }
  const out: File[] = [];
  for (const f of files) {
    if (id === "checksum")
      out.push(
        output(
          (await digest(f, p.algorithm)) + "  " + f.name + "\n",
          f.name + "." + p.algorithm.toLowerCase() + ".txt",
          "text/plain",
        ),
      );
    else if (id === "typeDetect" || id === "fileInfo")
      out.push(json(await info(f, id === "fileInfo"), f.name + "-" + id));
    else if (["htmlPDF", "htmlImage", "mdPDF"].includes(id))
      out.push(await printFile(f, id));
    else out.push(await tables(f, id, p));
  }
  return out;
}
