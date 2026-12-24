import { Comparison } from "../Comparison";
import { Picker } from "../Controls";
import { useEffect, useState, useRef } from "react";
import {
  Check,
  RefreshCw,
  Paperclip,
  FileUp,
  CircleCheck,
  CircleAlert,
  Download,
} from "lucide-react";
import { activeTab, type Tab } from "./page";
import {
  scanUploads,
  deliverUpload,
  prepare,
  requirements,
  type TargetField,
  type Rules,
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
  const [checking, setChecking] = useState(false);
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
        <button
          disabled={checking}
          className="secondary"
          onClick={() => refresh((v) => v + 1)}
        >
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
              disabled={checking}
              onClick={() => access(origin, true)}
            >
              Allow {new URL(origin).host}
            </button>
          ))}
        </details>
      )}
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Editor />
        </>
      ) : !scan ? (
        <p>Checking this page…</p>
      ) : !scan.fields.length ? (
        <>
          <p>
            No accessible file fields. Rescan after opening the form, or prepare
            a file here and select it manually.
          </p>
          <Editor tab={scan.tab} />
        </>
      ) : (
        <>
          <div className="field-list">
            {scan.fields.map((f, i) => (
              <button
                key={f.id}
                disabled={checking}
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
                disabled={checking}
                onClick={() => access(scan.fields[index].origin, false)}
              >
                Revoke access to {new URL(scan.fields[index].origin).host}
              </button>
            )}
          <Editor
            key={scan.fields[index].id}
            busy={checking}
            onChecking={setChecking}
            field={scan.fields[index]}
            tab={scan.tab}
          />
        </>
      )}
    </section>
  );
}
type Prepared = Awaited<ReturnType<typeof prepare>>;

function Checks({
  detected,
  rules,
  output,
}: {
  detected: Rules;
  rules: Rules;
  output: Prepared;
}) {
  const { file, dimensions, format } = output;
  const formats = detected.detectedFormats;
  const rows = [
    {
      label: "Format",
      target: formats.map((f) => f.toUpperCase()).join(" / "),
      actual: format.toUpperCase(),
      match: !formats.length || formats.includes(format),
    },
  ];
  if (dimensions) {
    for (const key of ["width", "height"] as const) {
      rows.push({
        label: key === "width" ? "Width" : "Height",
        target: detected[key] && detected[key] + " px",
        actual: dimensions[key] + " px",
        match: !+detected[key] || +detected[key] === dimensions[key],
      });
    }
  }
  const size =
    (file.size / 1000).toLocaleString("en", { maximumFractionDigits: 3 }) +
    " KB";
  const hasMinimum = detected.min || rules.min;
  const hasMaximum = detected.max || rules.max;
  if (hasMinimum)
    rows.push({
      label: "Minimum",
      target: detected.min && detected.min + " KB",
      actual: size,
      match: file.size >= +detected.min * 1000,
    });
  if (hasMaximum || !hasMinimum)
    rows.push({
      label: hasMaximum ? "Maximum" : "Size",
      target: detected.max && detected.max + " KB",
      actual: size,
      match: !+detected.max || file.size <= +detected.max * 1000,
    });
  return (
    <>
      <table className="upload-checks" aria-label="File requirements">
        <thead>
          <tr>
            <th>Check</th>
            <th>Detected</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} data-mismatch={!row.match}>
              <th scope="row">{row.label}</th>
              <td>{row.target || "—"}</td>
              <td>
                {row.actual}
                {row.target &&
                  (row.match ? (
                    <CircleCheck aria-label="Matches" />
                  ) : (
                    <CircleAlert aria-label="Different" />
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.some((row) => !row.match) && (
        <p className="rule-warning">
          Your settings differ from the detected requirements. Check the form
          before attaching.
        </p>
      )}
    </>
  );
}

function Editor({
  field,
  tab,
  busy = false,
  onChecking,
}: {
  field?: TargetField;
  tab?: Tab;
  busy?: boolean;
  onChecking?: (value: boolean) => void;
}) {
  const detected = requirements(field ?? { accept: "", label: "", hint: "" });
  const [rules, set] = useState(detected);
  const [originalFormat, remember] = useState(detected.format);
  const selection = useRef(0);
  async function chooseSource(source?: File) {
    const current = ++selection.current;
    choose(undefined);
    if (!source) return;
    try {
      const kind = await (await import("../engine")).detect(source);
      if (current !== selection.current) return;
      const format =
        detected.choices.find(
          (f) =>
            f === kind &&
            (!detected.detectedFormats.length ||
              detected.detectedFormats.includes(f)),
        ) || detected.format;
      remember(format);
      set((previous) => ({
        ...previous,
        format: previous.format === originalFormat ? format : previous.format,
      }));
      choose(source);
    } catch (err) {
      warn(errorText(err));
    }
  }
  const defaults = { ...detected, format: originalFormat };
  const [file, choose] = useState<File>();
  const [result, show] = useState<
    Prepared & { source: File; settings: Rules }
  >();
  const review =
    result?.source === file && result?.settings === rules ? result : undefined;
  const [error, warn] = useState("");
  const [outcome, finish] = useState<"verified" | "unconfirmed" | "stale">();
  const attempted = useRef(false);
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
          const output = await prepare(file, rules, field?.accept ?? "");
          if (live) show({ source: file, settings: rules, ...output });
        } catch (e) {
          if (live) warn(errorText(e));
        }
      });
    }, 260);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [file, rules, field?.accept]);
  async function attach() {
    if (!tab || !field || !review || review.issue || attempted.current) return;
    attempted.current = true;
    onChecking?.(true);
    warn("");
    let sent = false;
    try {
      const reader = new FileReader();
      const data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(review.file);
      });
      const active = await activeTab();
      if (active.id !== tab.id)
        throw Error("Return to the original tab and rescan.");
      sent = true;
      const result = await deliverUpload(active.id, field, {
        snapshot: field.snapshot,
        data,
        name: review.file.name,
        type: review.file.type,
      });
      if (!result.dispatched) {
        finish("stale");
        return;
      }
      finish(result.attached ? "verified" : "unconfirmed");
    } catch (e) {
      if (sent) finish("unconfirmed");
      else attempted.current = false;
      warn(errorText(e));
    } finally {
      onChecking?.(false);
    }
  }
  return (
    <div className="upload-sheet">
      <strong>{field?.label ?? "Prepare for manual upload"}</strong>
      {field?.embedded && <p>Embedded form · {field.origin}</p>}
      {field?.drop && (
        <p>
          Custom drop area. Check the widget after sending. Some sites only
          accept a manual drop.
        </p>
      )}
      {field && (
        <p>
          {[field.accept, field.hint].filter(Boolean).join(" · ") ||
            "No extra instructions found. Check the form before continuing."}
        </p>
      )}
      {!rules.choices.length ? (
        <>
          <p>
            This field doesn’t accept supported images or PDFs. Prepare the
            required format in All tools and choose it manually.
          </p>
          <a
            href="./index.html?workspace=tools"
            target="_blank"
            rel="noreferrer"
            className="secondary"
          >
            Open All tools
          </a>
        </>
      ) : (
        <>
          <fieldset disabled={busy || !!outcome}>
            <label className="source">
              <FileUp />
              Choose a file
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/bmp,image/gif,application/pdf"
                onChange={(e) => void chooseSource(e.target.files?.[0])}
              />
            </label>
            {file && (
              <p>
                {file.name} · {(file.size / 1000).toFixed(1)} KB
              </p>
            )}
          </fieldset>
          {file && (
            <Comparison
              before={file}
              after={review?.file}
              loading={!review && !error}
              alt="Prepared file"
            />
          )}
          <fieldset disabled={busy || !!outcome}>
            <div className="row">
              <h2>File settings</h2>
              {field &&
                !outcome &&
                JSON.stringify(defaults) !== JSON.stringify(rules) && (
                  <button type="button" onClick={() => set(defaults)}>
                    Reset
                  </button>
                )}
            </div>
            <div className="targets">
              <label>
                Format
                <Picker
                  label="Format"
                  value={rules.format}
                  options={rules.choices.map((f) => ({
                    value: f,
                    label: f.toUpperCase(),
                  }))}
                  onSelect={(format) =>
                    set({ ...rules, format: format as typeof rules.format })
                  }
                />
              </label>
              {rules.format !== "pdf" && (
                <label>
                  Fit
                  <Picker
                    label="Fit"
                    value={rules.fit}
                    options={[
                      { value: "Contain", label: "Add margins" },
                      { value: "Cover", label: "Crop to fit" },
                    ]}
                    onSelect={(fit) => set({ ...rules, fit })}
                  />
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
              <h2>
                {field && !outcome
                  ? "Review before attaching"
                  : "Prepared file"}
              </h2>
              <strong>{review.file.name}</strong>
              {review.unchanged && !review.issue && !outcome && (
                <p className="attachment-verified" role="status">
                  <CircleCheck />{" "}
                  {JSON.stringify(defaults) === JSON.stringify(rules)
                    ? "No changes needed. "
                    : ""}
                  Your original file fits these settings.
                </p>
              )}
              <Checks detected={detected} rules={rules} output={review} />
              {review.issue && <p role="alert">{review.issue}</p>}
              {field && !review.issue && !outcome && (
                <>
                  <p>
                    {field.existing && "Replaces " + field.existing + ". "}
                    Attaching shares this file with {new URL(field.origin).host}
                    . The site may upload it immediately.
                  </p>
                  <button
                    disabled={busy || !url}
                    className="primary"
                    onClick={attach}
                  >
                    <Paperclip />
                    {busy
                      ? "Checking attachment…"
                      : (field.drop ? "Drop on " : "Attach to ") + field.label}
                  </button>
                </>
              )}
              {outcome === "verified" && (
                <p role="status" className="attachment-verified">
                  <CircleCheck /> Verified in {field?.label}. The field kept the
                  file. Check the form before submitting.
                </p>
              )}
              {outcome === "unconfirmed" && (
                <p role="status" className="rule-warning">
                  Attachment unconfirmed. Check {field?.label} for the file
                  before adding it manually. The site may have already uploaded
                  it.
                </p>
              )}
              {outcome === "stale" && (
                <p role="alert">
                  The form has changed. Nothing was attached. Rescan or add the
                  file manually.
                </p>
              )}
              <a href={url} download={review.file.name} className="secondary">
                <Download />
                Download prepared file
              </a>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}
