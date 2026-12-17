import { canvas, num, check, read, encode, scale } from "./image";
import { output, stem, json, integer, join } from "./export-helpers";
import type { Params } from "./tools";
import { fileKind } from "./workflow";

async function icons(src: HTMLCanvasElement, name: string, p: Params) {
  const out: File[] = [];
  const png = async (n: number, opaque = false) => {
    const c = canvas(n, n);
    if (opaque) {
      c.fillStyle = "white";
      c.fillRect(0, 0, n, n);
    }
    c.drawImage(src, 0, 0, n, n);
    return encode(c);
  };
  if (p.platform) {
    for (const [os, sizes] of [
      ["Android", [48, 72, 96, 144, 192, 512]],
      ["iOS", [40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024]],
    ] as const) {
      if (p.platform === "Both" || p.platform === os)
        for (const n of sizes)
          out.push(
            output(
              await png(n, os === "iOS"),
              name + "-" + os + "-" + n + ".png",
            ),
          );
    }
    return out;
  }
  const le = (n: number, size = 4) => integer(n, size, true);
  const dirs = [],
    blobs = [];
  let offset = 6 + 16 * 3;
  for (const n of [16, 32, 48, 180, 192, 512]) {
    const blob = await png(n);
    out.push(output(blob, name + "-" + n + ".png"));
    if (n > 48) continue;
    dirs.push(
      join(
        Uint8Array.of(n, n, 0, 0),
        le(1, 2),
        le(32, 2),
        le(blob.size),
        le(offset),
      ),
    );
    offset += blob.size;
    blobs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return [
    ...out,
    output(
      join(Uint8Array.of(0, 0, 1, 0, 3, 0), ...dirs, ...blobs),
      name + ".ico",
      "image/x-icon",
    ),
  ];
}
async function processText(id: string, text: string, p: Params, name: string) {
  const optimize = id === "svgOpt";
  const precision = optimize ? num(p.precision, 0, 8) : undefined;
  const worker = optimize
    ? new Worker(new URL("./svg.worker.ts", import.meta.url), {
        type: "module",
      })
    : new Worker(new URL("./regex.worker.ts", import.meta.url), {
        type: "module",
      });
  return new Promise<File>((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(
          Error(
            optimize
              ? "Optimisation took too long. Try a simpler SVG."
              : "Expression took too long. Simplify the pattern.",
          ),
        ),
      optimize ? 10000 : 2000,
    );
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) reject(Error(data.error));
      else if (optimize)
        resolve(output(data.svg, name + ".min.svg", "image/svg+xml"));
      else resolve(json(data, "matches"));
    };
    worker.onerror = () => {
      clearTimeout(timer);
      reject(Error("Could not process this input. Check the format."));
    };
    worker.postMessage({ pattern: p.pattern, flags: p.flags, text, precision });
  }).finally(() => worker.terminate());
}
function asBase64(f: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });
}
async function source(f: File, id: string, p: Params) {
  check(f.size <= 10000000, "Use text files up to 10 MB.");
  const s = await f.text(),
    name = stem(f);
  const txt = (value: string) =>
    output(value, name + "-" + id + ".txt", "text/plain");
  if (id === "jsonFormat")
    return output(
      JSON.stringify(JSON.parse(s), null, num(p.spaces, 0, 4)),
      name + ".json",
      "application/json",
    );
  if (id === "regex") return processText(id, s, p, name);
  if (id === "urlCodec")
    return txt(
      p.mode === "Encode" ? encodeURIComponent(s) : decodeURIComponent(s),
    );
  if (id === "timestamp") {
    const factor = p.unit === "Seconds" ? 1000 : 1;
    if (/^-?\d+(\.\d+)?$/.test(s.trim())) {
      const date = new Date(Number(s) * factor);
      check(Number.isFinite(+date), "Timestamp is out of range.");
      return txt(date.toISOString());
    }
    const time = Date.parse(s.trim());
    check(Number.isFinite(time), "Use a Unix timestamp or ISO date.");
    return txt(String(time / factor));
  }
  if (id === "from64") {
    const b = atob(
      s.replace(/^data:image\/[\w+.-]+;base64,/i, "").replace(/\s/g, ""),
    );
    const file = output(
      Uint8Array.from(b, (x) => x.charCodeAt(0)),
      "source",
    );
    return output(await encode(await read(file)), name + ".png");
  }
  if (id === "svgOpt") {
    check(
      !/<!DOCTYPE|<!ENTITY/i.test(s) && /<svg[\s>]/.test(s),
      "Use an SVG without document types or entities.",
    );
    return processText(id, s, p, name);
  }
  const kind = p.language === "Auto" ? fileKind(f) : p.language.toLowerCase();
  if (kind === "js") {
    const code = (
      await (
        await import("terser")
      ).minify(s, {
        module: f.name.endsWith(".mjs"),
        mangle: false,
        compress: false,
      })
    ).code;
    check(code, "No executable JavaScript found.");
    return output(code, name + ".min.js", "text/javascript");
  }
  if (kind === "css")
    return output(
      (await import("csso")).minify(s).css,
      name + ".min.css",
      "text/css",
    );
  check(kind === "html", "Select HTML, CSS or JS for this input.");
  // Leave whitespace-sensitive elements, inline scripts and conditional comments intact.
  const html = s
    .trim()
    .replace(
      /<(pre|script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--(?!\[if)[\s\S]*?-->|[ \t\r\n]+(?=<)/gi,
      (m) => (m.startsWith("<!--") ? "" : m.startsWith("<") ? m : " "),
    );
  return output(html, name + ".min.html", "text/html");
}
export async function develop(files: File[], id: string, p: Params) {
  if (id === "uuid")
    return [
      output(
        Array.from({ length: num(p.count, 1, 10000) }, () =>
          crypto.randomUUID(),
        ).join("\n"),
        "ids.txt",
        "text/plain",
      ),
    ];
  if (id === "sprite") {
    const sizes = [];
    let w = 0,
      h = 0;
    for (const file of files) {
      const bitmap = await createImageBitmap(file);
      w = Math.max(w, bitmap.width);
      h = Math.max(h, bitmap.height);
      bitmap.close();
      sizes.push(file);
    }
    const columns = num(p.cols, 1, 200),
      c = canvas(w * columns, h * Math.ceil(files.length / columns));
    for (const [i, file] of sizes.entries())
      c.drawImage(
        (await read(file)).canvas,
        (i % columns) * w,
        Math.floor(i / columns) * h,
      );
    return [output(await encode(c), "sprites.png")];
  }
  const out: File[] = [];
  for (const f of files) {
    const name = stem(f);
    if (id === "base64") {
      const s = await asBase64(f);
      out.push(
        output(
          p.prefix === "Yes" ? s : s.split(",")[1],
          name + ".b64",
          "text/plain",
        ),
      );
    } else if (id === "favicon" || id === "appIcons")
      out.push(...(await icons((await read(f)).canvas, name, p)));
    else if (id === "responsive") {
      const widths = new Set(p.widths.split(",").map((x) => num(x, 1, 8192)));
      check(
        widths.size <= 12 && out.length + widths.size <= 200,
        "Choose up to 12 sizes and 200 total images.",
      );
      const src = (await read(f)).canvas;
      for (const w of widths)
        out.push(
          output(
            await encode(
              scale(
                src,
                w,
                Math.max(1, Math.round((src.height * w) / src.width)),
              ),
              p.format,
            ),
            name + "-" + w + "." + p.format,
          ),
        );
    } else out.push(await source(f, id, p));
  }
  return out;
}
