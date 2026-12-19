import { step, type Step } from "../tools";

type Attachment = {
  snapshot: string;
  name: string;
  type: string;
  data: string;
};
export type Field = {
  id: string;
  label: string;
  hint: string;
  accept: string;
  existing: string;
  snapshot: string;
};
// Runs in Chrome's isolated world. Identity survives rescans, never a replaced node.
export function uploadFields(attachment: Attachment | null) {
  const world = globalThis as typeof globalThis & {
    omnivertoFields?: WeakMap<HTMLInputElement, string>;
  };
  const ids = (world.omnivertoFields ??= new WeakMap());
  const fields: Field[] = [];
  const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 600);
  for (const el of document.querySelectorAll<HTMLInputElement>(
    "input[type=file i]",
  )) {
    if (el.matches(":disabled") || el.webkitdirectory) continue;
    const ref = (attr: string) =>
      (el.getAttribute(attr) || "")
        .split(/\s+/)
        .map((k) => document.getElementById(k)?.textContent || "")
        .join(" ");
    const label =
      clean(
        el.ariaLabel ||
          ref("aria-labelledby") ||
          Array.from(el.labels || [], (l) => l.innerText).join(" ") ||
          el.name ||
          el.id,
      ) || "File " + (fields.length + 1);
    let box = el.parentElement;
    if (
      box &&
      !box.matches("form,body") &&
      (box.matches("label") || !box.innerText.trim()) &&
      box.parentElement?.querySelectorAll("input[type=file i]").length === 1
    )
      box = box.parentElement;
    const nearby =
      box &&
      !box.matches("body") &&
      box.querySelectorAll("input[type=file i]").length === 1
        ? box.innerText
        : el.nextElementSibling?.matches("small,span,p")
          ? el.nextElementSibling.textContent || ""
          : "";
    const hint = clean(
      [ref("aria-describedby"), el.title, nearby.replace(label, "")].join(" "),
    );
    if (!ids.has(el))
      ids.set(el, crypto.getRandomValues(new Uint32Array(4)).join("-"));
    const id = ids.get(el)!,
      accept = el.accept,
      existing = Array.from(el.files || [], (f) => f.name).join(", ");
    const snapshot = JSON.stringify([
      location.href,
      el.form?.action,
      el.name,
      id,
      label,
      hint,
      accept,
      existing,
      el.multiple,
    ]);
    if (attachment?.snapshot === snapshot) {
      const dt = new DataTransfer();
      const binary = atob(attachment.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      dt.items.add(
        new File([bytes], attachment.name, { type: attachment.type }),
      );
      el.files = dt.files;
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return {
        fields,
        dispatched: true,
        attached:
          el.isConnected &&
          el.files?.length === 1 &&
          el.files[0].name === attachment.name &&
          el.files[0].size === bytes.length,
      };
    }
    fields.push({ id, label, hint, accept, existing, snapshot });
  }
  return { fields, attached: false, dispatched: false };
}
const types = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};
type Format = keyof typeof types;
export function requirements(field: Pick<Field, "label" | "hint" | "accept">) {
  const text = field.label + " " + field.hint;
  const formats = (s: string) =>
    Array.from(
      new Set(
        Array.from(
          s.toLowerCase().matchAll(/\b(jpe?g|png|webp|pdf)\b/g),
          (m) => m[1].replace("jpeg", "jpg") as Format,
        ),
      ),
    );
  const named = formats(text);
  const allowed =
    field.accept && field.accept !== "*/*" ? formats(field.accept) : named;
  if (/image\/\*/i.test(field.accept)) allowed.push("jpg", "png", "webp");
  const choices = Array.from(
    new Set(
      allowed.length || (field.accept && field.accept !== "*/*")
        ? allowed
        : (Object.keys(types) as Format[]),
    ),
  );
  const pair = text.match(
    /\b(\d{1,5})\s*(?:px|pixels?)?\s*[x×*]\s*(\d{1,5})(?:px|pixels?)?\b(?!\s*(?:mm|cm|inches))/i,
  );
  const width = pair?.[1] || text.match(/width\D{0,10}(\d+)\s*px/i)?.[1] || "";
  const height =
    pair?.[2] || text.match(/height\D{0,10}(\d+)\s*px/i)?.[1] || "";
  let min = "",
    max = "";
  const kb = (n: string, unit: string) =>
    String(Number(n) * (/^m/i.test(unit) ? 1000 : 1));
  const range = text.match(
    /(\d+(?:\.\d+)?)\s*(kb|mb)?\s*(?:[-–—]|to|and)\s*(\d+(?:\.\d+)?)\s*(kb|mb)\b/i,
  );
  if (range) {
    min = kb(range[1], range[2] || range[4]);
    max = kb(range[3], range[4]);
  } else
    for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(kb|mb)\b/gi)) {
      if (
        /(?:min(?:imum)?|at least|≥)[^\d]{0,15}$/i.test(text.slice(0, m.index))
      )
        min = kb(m[1], m[2]);
      else max = kb(m[1], m[2]);
    }
  return {
    choices,
    format: named.find((f) => choices.includes(f)) || choices[0] || "",
    width,
    height,
    min,
    max,
    fit: "Contain",
  };
}
export type Rules = ReturnType<typeof requirements>;
export async function prepare(file: File, r: Rules, accept: string) {
  const { detect, run } = await import("../engine");
  const src = await detect(file);
  const { format, width, height, min, max, fit } = r;
  const image = format !== "pdf";
  if (!format || !["png", "jpg", "bmp", "webp", "gif", "pdf"].includes(src))
    throw Error(
      "Choose a JPG, PNG, WebP, BMP, GIF or PDF for a supported field.",
    );
  if (+min < 0 || +max < 0 || (+max && +min > +max))
    throw Error("Check the file size range.");
  const steps: Step[] = [];
  if (!image && src !== "pdf") steps.push(step("pdf"));
  if (image) {
    if (src === "pdf")
      steps.push(step("render", { format: "png", scale: "2" }));
    if (+width || +height)
      steps.push(
        step("resize", { width: width || "0", height: height || "0", fit }),
      );
    if (format !== src || steps.length) steps.push(step("convert", { format }));
  }
  const execute = async (input: File, steps: Step[]) => {
    const result = await run([input], steps, () => {});
    if (result.length !== 1)
      throw Error("Choose a single-page PDF to make one image.");
    return result[0];
  };
  let out = steps.length ? await execute(file, steps) : file;
  if (
    ((+max && out.size > +max * 1000) || (image && out.size < +min * 1000)) &&
    format !== "png"
  ) {
    const compress = image
      ? step("compress", {
          format,
          maxKB: String(Math.floor(+max || 20000)),
          minKB: String(Math.ceil(+min)),
        })
      : step("pdfCompress", { maxKB: String(Math.floor(+max)) });
    out = image
      ? await execute(file, [
          ...steps.filter((s) => s.id !== "convert"),
          compress,
        ])
      : await execute(out, [compress]);
  }
  let dimensions = "";
  if (image) {
    const bitmap = await createImageBitmap(out);
    const { width: w, height: h } = bitmap;
    bitmap.close();
    if ((+width && +width !== w) || (+height && +height !== h))
      throw Error("The output dimensions differ from the requested size.");
    dimensions = w + " × " + h + " px";
  }
  if ((await detect(out)) !== format)
    throw Error("Could not produce the selected format.");
  if (!out.size || out.size < +min * 1000 || (+max && out.size > +max * 1000))
    throw Error(
      "Result is " +
        out.size +
        " bytes, outside the requested range. Try a different image or format.",
    );
  if (out.size > 20000000)
    throw Error("Direct attachment supports files up to 20 MB.");
  const ext =
    format === "jpg" && /\.jpeg\b/i.test(accept) && !/\.jpg\b/i.test(accept)
      ? "jpeg"
      : format;
  return {
    file: new File([out], file.name.replace(/\.[^.]*$/, "") + "." + ext, {
      type: types[format],
    }),
    dimensions,
  };
}
