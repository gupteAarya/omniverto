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
  drop: boolean;
  snapshot: string;
};
// Runs in Chrome's isolated world. Identity survives rescans, never a replaced node.
export async function uploadFields(attachment: Attachment | null) {
  const world = globalThis as typeof globalThis & {
    omnivertoFields?: WeakMap<Element | File, string>;
  };
  const ids = (world.omnivertoFields ??= new WeakMap());
  const identity = (item: Element | File) => {
    if (!ids.has(item))
      ids.set(item, crypto.getRandomValues(new Uint32Array(4)).join("-"));
    return ids.get(item)!;
  };
  const fields: Field[] = [];
  const embeds = new Set<string>();
  const origin = window.origin;
  const scan = {
    fields,
    origin,
    embeds: [] as string[],
    attached: false,
    dispatched: false,
  };
  const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 600);
  const dropSelector =
    ".dropzone,.drop-zone,.file-drop,.file-dropzone,.filepond--root,[data-dropzone],[data-drop-zone],[data-file-drop],[ondrop]";
  const widget = dropSelector + ', [role="button"],.moxie-shim';
  const fileSelector = "input[type=file i]";
  const roots: (Document | ShadowRoot)[] = [document];
  for (const root of roots) {
    for (const node of root.querySelectorAll("*")) {
      if (node.shadowRoot) roots.push(node.shadowRoot);
    }
    for (const frame of root.querySelectorAll<HTMLIFrameElement>(
      "iframe[src]",
    )) {
      if (!frame.getClientRects().length || frame.hidden) continue;
      try {
        const url = new URL(frame.src);
        if (/^https?:$/.test(url.protocol) && url.origin !== origin)
          embeds.add(url.origin);
      } catch {
        /* no requestable host */
      }
    }
    for (const el of root.querySelectorAll<HTMLElement>(
      fileSelector + "," + dropSelector,
    )) {
      const input = el instanceof HTMLInputElement ? el : null;
      if (
        el.closest(
          "[inert],[aria-disabled=true],.dz-disabled,.dropzone.disabled",
        ) ||
        el.matches(":disabled") ||
        input?.webkitdirectory
      )
        continue;
      if (
        !input &&
        (!el.getClientRects().length ||
          el.querySelector(fileSelector) ||
          el.shadowRoot?.querySelector(fileSelector) ||
          el.querySelector(dropSelector))
      )
        continue;
      const ref = (attr: string) =>
        (el.getAttribute(attr) || "")
          .split(/\s+/)
          .map((k) => root.getElementById(k)?.textContent || "")
          .join(" ")
          .trim();
      const wrapper = input?.closest<HTMLElement>(widget);
      let box = el.parentElement;
      if (input) {
        for (let depth = 0; box && depth < 4; depth++) {
          const next: HTMLElement | null = box.parentElement;
          if (
            !next ||
            next.matches("body,html") ||
            next.querySelector(
              "select,textarea,input:not([type=file i],[type=hidden i])",
            ) ||
            next.querySelectorAll(fileSelector).length !== 1 ||
            (!box.matches("label") && box.innerText.trim())
          )
            break;
          box = next;
        }
      }
      const nearby = wrapper?.matches(".filepond--root")
        ? wrapper.querySelector<HTMLElement>(".filepond--drop-label")
            ?.innerText || ""
        : input
          ? box &&
            !box.matches("body") &&
            box.querySelectorAll(fileSelector).length === 1
            ? box.innerText
            : [el.previousElementSibling, el.nextElementSibling]
                .filter((n) => n?.matches("small,span,p"))
                .map((n) => n?.textContent)
                .join(" ")
          : el.innerText;
      const widgetLabel =
        wrapper?.ariaLabel ||
        wrapper?.innerText ||
        (!input ? el.innerText : "");
      const accept =
        input?.accept || el.dataset.accept || wrapper?.dataset.accept || "";
      const name = clean(
        el.ariaLabel ||
          ref("aria-labelledby") ||
          (el.previousElementSibling?.matches("label")
            ? el.previousElementSibling.textContent
            : "") ||
          input?.labels?.[0]?.innerText ||
          (root instanceof ShadowRoot ? root.host.ariaLabel : "") ||
          widgetLabel ||
          (wrapper?.matches(".moxie-shim") ? nearby.split("\n")[0] : "") ||
          (el.classList.contains("dz-hidden-input") ? "Drag and drop" : "") ||
          input?.name ||
          (!/^html5_|^filepond--/i.test(el.id) ? el.id : ""),
      );
      const label =
        name.slice(0, 100) ||
        (accept
          ? accept.toUpperCase() + " upload"
          : (input ? "File " : "Drop area ") + (fields.length + 1));
      const hints = [
        ref("aria-describedby"),
        el.title,
        nearby
          .replace(label, "")
          .replace(/\b[\w.-]+\.\w+\s+\d+(?:\.\d+)?\s*(KB|MB)\b/gi, ""),
        el.dataset.maxFileSize || wrapper?.dataset.maxFileSize || "",
      ]
        .map(clean)
        .filter(Boolean);
      const hint = clean([...new Set(hints)].join(" "));
      const id = identity(el);
      const existing = Array.from(input?.files || [], (f) => f.name).join(", ");
      const snapshot = JSON.stringify([
        location.href,
        input?.form?.action,
        input?.name,
        id,
        label,
        hint,
        accept,
        existing,
        Array.from(input?.files || [], identity),
        input?.multiple,
      ]);
      if (attachment?.snapshot === snapshot) {
        const dt = new DataTransfer();
        const binary = atob(attachment.data);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        const file = new File([bytes], attachment.name, {
          type: attachment.type,
        });
        dt.items.add(file);
        if (!input) {
          // Dispatch once. A cancelled event alone doesn't prove that a widget retained the file.
          el.dispatchEvent(
            new DragEvent("drop", {
              dataTransfer: dt,
              bubbles: true,
              cancelable: true,
              composed: true,
            }),
          );
          return { ...scan, dispatched: true };
        }
        const address = location.href;
        input.files = dt.files;
        input.dispatchEvent(
          new Event("input", { bubbles: true, composed: true }),
        );
        input.dispatchEvent(new Event("change", { bubbles: true }));
        // Let reactive widgets clear or replace the input. Never dispatch a second time.
        await new Promise((resolve) => setTimeout(resolve, 350));
        return {
          ...scan,
          dispatched: true,
          attached:
            location.href === address &&
            input.isConnected &&
            input.type === "file" &&
            input.files?.length === 1 &&
            input.files[0] === file,
        };
      }
      fields.push({
        id,
        label,
        hint,
        accept,
        existing,
        snapshot,
        drop: !input,
      });
    }
  }
  scan.embeds = [...embeds];
  return scan;
}
export type TargetField = Field & {
  documentId: string;
  origin: string;
  embedded: boolean;
  topDocument: string;
};
export async function scanUploads(tabId: number) {
  const frames = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: uploadFields,
    args: [null],
  });
  const top = frames.find((f) => f.frameId === 0);
  if (!top?.result || !top.documentId)
    throw Error(
      "Click the Omniverto toolbar icon on the form page to grant access.",
    );
  const fields: TargetField[] = [];
  const embeds = new Set<string>();
  const seen = new Set<string>();
  for (const { result, documentId, frameId } of frames) {
    if (!result || !documentId || result.origin === "null") continue;
    seen.add(result.origin);
    result.embeds.forEach((o) => embeds.add(o));
    for (const field of result.fields)
      fields.push({
        ...field,
        documentId,
        origin: result.origin,
        embedded: frameId !== 0,
        topDocument: top.documentId,
      });
  }
  return { fields, hosts: [...embeds].filter((o) => !seen.has(o)) };
}
export async function deliverUpload(
  tabId: number,
  field: TargetField,
  attachment: Attachment,
) {
  // Never broadcast file contents. Both the outer document and destination must still be the reviewed ones.
  const [current] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => location.href,
  });
  if (current.documentId !== field.topDocument)
    throw Error("The form has changed. Rescan before attaching.");
  const [frame] = await chrome.scripting
    .executeScript({
      target: { tabId, documentIds: [field.documentId] },
      func: uploadFields,
      args: [attachment],
    })
    .catch(() => []);
  if (!frame?.result)
    throw Error("The upload field is unavailable. Rescan the form.");
  return frame.result;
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
    field.accept && field.accept !== "*/*" ? formats(field.accept) : [...named];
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
    detectedFormats: named.length ? named : allowed,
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
  if (image && [width, height].some((n) => !Number.isInteger(+n) || +n < 0))
    throw Error(
      "Use whole pixel dimensions or leave them blank for automatic sizing.",
    );
  if (
    ![+min, +max].every((n) => Number.isFinite(n) && n >= 0) ||
    (+max && +min > +max)
  )
    throw Error("Check the file size range.");
  const steps: Step[] = [];
  let resize = image && !!(+width || +height);
  if (resize && format === src) {
    const original = await createImageBitmap(file);
    resize = !!(
      (+width && original.width !== +width) ||
      (+height && original.height !== +height)
    );
    original.close();
  }
  if (!image && src !== "pdf") steps.push(step("pdf"));
  if (image) {
    if (src === "pdf")
      steps.push(step("render", { format: "png", scale: "2" }));
    if (resize)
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
  let issue = "";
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
    try {
      out = image
        ? await execute(file, [
            ...steps.filter((s) => s.id !== "convert"),
            compress,
          ])
        : await execute(out, [compress]);
    } catch (error) {
      issue =
        error instanceof Error
          ? error.message
          : "Could not compress to this size.";
    }
  }
  let dimensions: { width: number; height: number } | undefined;
  if (image) {
    const bitmap = await createImageBitmap(out);
    const { width: w, height: h } = bitmap;
    bitmap.close();
    if ((+width && +width !== w) || (+height && +height !== h))
      issue = "The output dimensions differ from the requested size.";
    dimensions = { width: w, height: h };
  }
  if ((await detect(out)) !== format)
    throw Error("Could not produce the selected format.");
  if (!out.size) throw Error("The result is empty.");
  if (out.size < +min * 1000 || (+max && out.size > +max * 1000))
    issue ||=
      "Outside the requested size range. Try a different image or format.";
  if (out.size > 20000000)
    issue ||=
      "Direct attachment supports files up to 20 MB. Download and attach manually.";
  const ext =
    format === "jpg" && /\.jpeg\b/i.test(accept) && !/\.jpg\b/i.test(accept)
      ? "jpeg"
      : format;
  const suffix = file.name.split(".").pop()?.toLowerCase();
  const validName =
    file.name.includes(".") &&
    (suffix === ext ||
      (format === "jpg" &&
        suffix === "jpeg" &&
        (!/\.jpg\b/i.test(accept) || /\.jpeg\b/i.test(accept))));
  const unchanged = out === file && validName && file.type === types[format];
  return {
    unchanged,
    file: unchanged
      ? file
      : new File([out], file.name.replace(/\.[^.]*$/, "") + "." + ext, {
          type: types[format],
        }),
    dimensions,
    format,
    issue,
  };
}
