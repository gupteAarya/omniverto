import { useEffect, useState } from "react";
import { Check, RefreshCw, Paperclip, FileUp } from "lucide-react";
import { activeTab, inject, type Tab } from "./page";
import { uploadFields, prepare, requirements, type Field } from "./upload";

function objectUrl(blob?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!blob) {
      set("");
      return;
    }
    const url = URL.createObjectURL(blob);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return url;
}
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export function SmartUpload() {
  const [scan, setScan] = useState<{ tab: Tab; fields: Field[] }>();
  const [index, pick] = useState(0);
  const [revision, refresh] = useState(0);
  const [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    const reload = () => refresh((v) => v + 1);
    chrome.tabs.onActivated.addListener(reload);
    setScan(undefined);
    warn("");
    pick(0);
    void activeTab()
      .then(async (tab) => {
        const { fields } = await inject(tab, uploadFields, [null]);
        if (live) setScan({ fields, tab });
      })
      .catch((e) => live && warn(errorText(e)));
    return () => {
      live = false;
      chrome.tabs.onActivated.removeListener(reload);
    };
  }, [revision]);
  return (
    <section className="smart">
      <div className="row">
        <h2>Upload fields {scan && "· " + scan.fields.length}</h2>
        <button className="secondary" onClick={() => refresh((v) => v + 1)}>
          <RefreshCw />
          Rescan
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !scan ? (
        <p>Checking this page…</p>
      ) : !scan.fields.length ? (
        <p>
          No available file fields. Open the upload form, then rescan. Embedded
          frames and custom drop zones are not supported.
        </p>
      ) : (
        <>
          <div className="field-list">
            {scan.fields.map((f, i) => (
              <button
                key={f.id}
                aria-pressed={index === i}
                onClick={() => pick(i)}
              >
                <Paperclip />
                {f.label}
                {index === i && <Check />}
              </button>
            ))}
          </div>
          <Editor
            key={scan.fields[index].id}
            field={scan.fields[index]}
            tab={scan.tab}
          />
        </>
      )}
    </section>
  );
}
function Editor({ field, tab }: { field: Field; tab: Tab }) {
  const [rules, set] = useState(() => requirements(field));
  const [file, choose] = useState<File>();
  const [review, show] = useState<{
    file: File;
    dimensions: string;
    preview: Blob;
    pages?: number;
  }>();
  const [error, warn] = useState("");
  const [busy, work] = useState(false);
  const [done, finish] = useState(false);
  const url = objectUrl(review?.file),
    preview = objectUrl(review?.preview);
  function reset() {
    show(undefined);
    warn("");
  }
  async function perform(fn: () => Promise<void>) {
    work(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(errorText(e));
    } finally {
      work(false);
    }
  }
  async function process() {
    if (!file) return;
    const result = await prepare(file, rules, field.accept);
    const pdf =
      rules.format === "pdf"
        ? await (await import("../pdf")).pagePreview(result.file, 1)
        : null;
    show({ ...result, preview: pdf?.blob || result.file, pages: pdf?.count });
  }
  async function attach() {
    if (!review) return;
    const reader = new FileReader();
    const data = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(review.file);
    });
    const active = await activeTab();
    if (active.id !== tab.id)
      throw Error("Return to the original tab and rescan.");
    const result = await inject(active, uploadFields, [
      {
        snapshot: field.snapshot,
        data,
        name: review.file.name,
        type: review.file.type,
      },
    ]);
    if (!result.attached)
      throw Error("The form has changed. Rescan before attaching.");
    finish(true);
  }
  if (done)
    return (
      <p role="status">
        Attached {review?.file.name} to {field.label}. Check the form before
        submitting.
      </p>
    );
  return (
    <div className="upload-sheet">
      <strong>{field.label}</strong>
      <p>
        {[field.accept, field.hint].filter(Boolean).join(" · ") ||
          "No extra instructions found. Check the form before continuing."}
      </p>
      {!rules.choices.length ? (
        <p>This field doesn’t accept supported images or PDFs.</p>
      ) : (
        <>
          <fieldset disabled={busy} onChange={reset}>
            <label className="source">
              <FileUp />
              Choose a file
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/bmp,image/gif,application/pdf"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </label>
            {file && (
              <p>
                {file.name} · {(file.size / 1000).toFixed(1)} KB
              </p>
            )}
            <h2>Check the requirements</h2>
            <div className="targets">
              <label>
                Format
                <select
                  value={rules.format}
                  onChange={(e) =>
                    set({
                      ...rules,
                      format: e.target.value as typeof rules.format,
                    })
                  }
                >
                  {rules.choices.map((f) => (
                    <option key={f} value={f}>
                      {f.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              {rules.format !== "pdf" && (
                <label>
                  Fit
                  <select
                    value={rules.fit}
                    onChange={(e) => set({ ...rules, fit: e.target.value })}
                  >
                    <option value="Contain">Add margins</option>
                    <option value="Cover">Crop to fit</option>
                  </select>
                </label>
              )}
              {(
                [
                  ["width", "Width (px)"],
                  ["height", "Height (px)"],
                  ["min", "Minimum KB"],
                  ["max", "Maximum KB"],
                ] as const
              ).map(([k, label], i) =>
                i < 2 && rules.format === "pdf" ? null : (
                  <label key={k}>
                    {label}
                    <input
                      type="number"
                      min={0}
                      step={i < 2 ? 1 : "any"}
                      placeholder={i < 2 ? "Auto" : "No limit"}
                      value={rules[k]}
                      onChange={(e) => set({ ...rules, [k]: e.target.value })}
                    />
                  </label>
                ),
              )}
            </div>
            {rules.format === "pdf" && rules.max && (
              <p>
                Compressing a PDF flattens its pages and removes links, forms
                and selectable text.
              </p>
            )}
            {!review && (
              <button
                className="primary"
                disabled={!file}
                onClick={() => perform(process)}
              >
                {busy ? "Preparing…" : "Prepare file"}
              </button>
            )}
          </fieldset>
          {review && (
            <div className="review">
              <h2>Review before attaching</h2>
              <img src={preview} alt="Prepared file" />
              <strong>{review.file.name}</strong>
              <p>
                {review.dimensions || "Page 1 of " + review.pages} ·{" "}
                {review.file.size.toLocaleString()} bytes
              </p>
              <a href={url} download={review.file.name} className="secondary">
                Download to inspect
              </a>
              <p>
                {field.existing && "Replaces " + field.existing + ". "}Attaching
                shares this file with{" "}
                {tab.url ? new URL(tab.url).host : "this site"}. The site may
                upload it immediately.
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={() => perform(attach)}
              >
                <Paperclip />
                Attach to {field.label}
              </button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}
