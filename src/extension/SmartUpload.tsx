import { Comparison } from "../Comparison";
import { useEffect, useState, useRef } from "react";
import { Check, RefreshCw, Paperclip, FileUp } from "lucide-react";
import { activeTab, type Tab } from "./page";
import {
  scanUploads,
  deliverUpload,
  prepare,
  requirements,
  type TargetField,
} from "./upload";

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
  const [scan, setScan] = useState<{
    tab: Tab;
    fields: TargetField[];
    hosts: string[];
  }>();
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
        const { fields, hosts } = await scanUploads(tab.id);
        if (live) setScan({ fields, hosts, tab });
      })
      .catch((e) => live && warn(errorText(e)));
    return () => {
      live = false;
      chrome.tabs.onActivated.removeListener(reload);
    };
  }, [revision]);
  async function access(origin: string, grant: boolean) {
    const url = new URL(origin);
    const permission = { origins: [url.protocol + "//" + url.hostname + "/*"] };
    try {
      if (grant) {
        if (!(await chrome.permissions.request(permission))) return;
      } else await chrome.permissions.remove(permission);
      refresh((v) => v + 1);
    } catch {
      warn(
        "Chrome blocked access. Try opening the embedded form in its own tab.",
      );
    }
  }
  return (
    <section className="smart">
      <div className="row">
        <h2>Upload fields {scan && "· " + scan.fields.length}</h2>
        <button className="secondary" onClick={() => refresh((v) => v + 1)}>
          <RefreshCw />
          Rescan
        </button>
      </div>
      {scan && !!scan.hosts.length && (
        <details className="frame-access" open={!scan.fields.length}>
          <summary>Check embedded forms ({scan.hosts.length})</summary>
          <p>
            Only allow the site you recognise. Chrome grants access to that host
            across tabs until revoked.
          </p>
          {scan.hosts.map((origin) => (
            <button
              key={origin}
              className="secondary"
              onClick={() => access(origin, true)}
            >
              Allow {new URL(origin).host}
            </button>
          ))}
        </details>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !scan ? (
        <p>Checking this page…</p>
      ) : !scan.fields.length ? (
        <p>
          No available file fields. Open the upload form, then rescan. Some
          widgets require a manual file selection.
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
                {scan.fields.filter((other) => other.label === f.label).length >
                  1 && <small>#{i + 1}</small>}
                {f.embedded && <small>{new URL(f.origin).host}</small>}
                {index === i && <Check />}
              </button>
            ))}
          </div>
          {scan.fields[index].embedded &&
            scan.tab.url &&
            scan.fields[index].origin !== new URL(scan.tab.url).origin && (
              <button
                className="secondary"
                onClick={() => access(scan.fields[index].origin, false)}
              >
                Revoke access to {new URL(scan.fields[index].origin).host}
              </button>
            )}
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
function Editor({ field, tab }: { field: TargetField; tab: Tab }) {
  const [rules, set] = useState(() => requirements(field));
  const [file, choose] = useState<File>();
  const [result, show] = useState<{
    source: File;
    settings: typeof rules;
    file: File;
  }>();
  const review =
    result?.source === file && result?.settings === rules ? result : undefined;
  const [error, warn] = useState("");
  const [busy, work] = useState(false);
  const [done, finish] = useState(false);
  const url = objectUrl(review?.file);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    warn("");
    show(undefined);
    if (!file) return;
    let live = true;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (!live) return;
        try {
          const output = await prepare(file, rules, field.accept);
          if (live) show({ source: file, settings: rules, file: output.file });
        } catch (e) {
          if (live) warn(errorText(e));
        }
      });
    }, 260);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [file, rules, field.accept]);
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
    const result = await deliverUpload(active.id, field, {
      snapshot: field.snapshot,
      data,
      name: review.file.name,
      type: review.file.type,
    });
    if (field.drop && result.dispatched) {
      finish(true);
      return;
    }
    if (!result.attached)
      throw Error(
        result.dispatched
          ? "The site cleared or replaced the field. Check the form before trying again."
          : "The form has changed. Rescan before attaching.",
      );
    finish(true);
  }
  if (done)
    return (
      <p role="status">
        {field.drop
          ? "Sent a drop to"
          : "Attached " + review?.file.name + " to"}{" "}
        {field.label}.{" "}
        {field.drop
          ? "Check the widget for the file before continuing. If it ignored the drop, use the downloaded file manually."
          : "Check the form before submitting."}
        {field.drop && (
          <a href={url} download={review?.file.name} className="secondary">
            Download prepared file
          </a>
        )}
      </p>
    );
  return (
    <div className="upload-sheet">
      <strong>{field.label}</strong>
      {field.embedded && <p>Embedded form · {field.origin}</p>}
      {field.drop && (
        <p>
          Custom drop area. Check the widget after sending. Some sites only
          accept a manual drop.
        </p>
      )}
      <p>
        {[field.accept, field.hint].filter(Boolean).join(" · ") ||
          "No extra instructions found. Check the form before continuing."}
      </p>
      {!rules.choices.length ? (
        <p>This field doesn’t accept supported images or PDFs.</p>
      ) : (
        <>
          <fieldset disabled={busy}>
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
            {file && (
              <Comparison
                before={file}
                after={review?.file}
                loading={!review && !error}
                alt="Prepared file"
              />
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
          </fieldset>
          {review && (
            <div className="review">
              <h2>Review before attaching</h2>
              <strong>{review.file.name}</strong>
              <a href={url} download={review.file.name} className="secondary">
                Download to inspect
              </a>
              <p>
                {field.existing && "Replaces " + field.existing + ". "}Attaching
                shares this file with {new URL(field.origin).host}. The site may
                upload it immediately.
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={() => perform(attach)}
              >
                <Paperclip />
                {field.drop ? "Drop on" : "Attach to"} {field.label}
              </button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}
