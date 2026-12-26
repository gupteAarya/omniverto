import { useEffect, useState, useRef, type ReactNode } from "react";
import { Download, Plus, Trash2, Play } from "lucide-react";
import { spec, type Params, type Step } from "../tools";
import { TextInput } from "../Controls";
import { branch, branches, suggestions, type Branch } from "./versions";
import {
  bytes,
  matched,
  quiet,
  zipEntries,
  tree,
  rank,
  total,
  selected,
} from "./process";
import { run } from "../engine";
import { conflict } from "../workflow";
import "./extra.css";

type Props = {
  files: File[];
  s: Step;
  update: (p: Params) => void;
  fields: (s: Step, patch: (p: Params) => void) => ReactNode;
};
function Versions({ s, files, update, fields }: Props) {
  const all = branches(s.p);
  const [sizes, setSizes] = useState<{
    files: File[];
    s: Step;
    message: string;
  }>();
  const status = sizes?.files === files && sizes.s === s ? sizes.message : "";
  async function checkSizes() {
    setSizes({ files, s, message: "Checking…" });
    try {
      const outputs = await run(files, [s], () => {});
      setSizes({
        files,
        s,
        message:
          outputs.length + " files · " + bytes(total(outputs)) + " before ZIP",
      });
    } catch (e) {
      setSizes({ files, s, message: (e as Error).message });
    }
  }
  const save = (a: Branch[]) => update({ values: JSON.stringify(a) });
  const edit = (i: number, b: Branch) =>
    save(all.map((v, j) => (j === i ? b : v)));
  const options = suggestions(files);
  return (
    <div className="extra-list">
      <p>
        Each version starts with the same input. Download separately or bundle
        the results in a ZIP.
      </p>
      {files.length > 0 && all.length >= 2 && (
        <div className="extra-line">
          <button
            type="button"
            disabled={status === "Checking…"}
            onClick={checkSizes}
          >
            Check size
          </button>
          <small role="status">{status}</small>
        </div>
      )}
      {all.map((b, i) => {
        const issue = conflict(files, b.steps);
        return (
          <section key={i} className="version-row">
            <div className="extra-line">
              <b>{i + 1}</b>
              <TextInput
                aria-label={"Output " + (i + 1) + " name"}
                maxLength={70}
                value={b.label}
                onChange={(e) => edit(i, { ...b, label: e.target.value })}
              />
              <button
                type="button"
                aria-label={"Remove output " + (i + 1)}
                onClick={() => save(all.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
            {issue && <p role="alert">{issue.reason}</p>}
            {b.steps.map((item, j) => (
              <details key={j + item.id}>
                <summary>
                  {spec(item.id).label} ·{" "}
                  {[
                    item.p.size,
                    item.p.width && item.p.width + "px",
                    item.p.format?.toUpperCase(),
                    item.p.maxKB && item.p.maxKB + " KB",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Settings"}
                </summary>
                {fields(item, (patch) =>
                  edit(i, {
                    ...b,
                    steps: b.steps.map((v, k) =>
                      k === j ? { ...v, p: { ...v.p, ...patch } } : v,
                    ),
                  }),
                )}
                {!spec(item.id).fields.length && (
                  <small>{spec(item.id).hint}</small>
                )}
              </details>
            ))}
          </section>
        );
      })}
      {all.length < 8 && (
        <div className="extra-picks">
          {options.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => save([...all, branch(label)])}
            >
              <Plus size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
      {all.length < 2 && <small>Choose at least two outputs.</small>}
    </div>
  );
}
type Row = { name: string; size?: number; start?: number; end?: number };
function Inspect({ files, s, update, fields }: Props) {
  const f = files[0],
    { id, p } = s;
  const [rows, set] = useState<Row[]>([]),
    [error, warn] = useState(""),
    [query, find] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const until = useRef<number>(Infinity);
  const [busy, wait] = useState(false);
  const [url, link] = useState("");
  useEffect(() => {
    if (!f || id !== "silence") return;
    const u = URL.createObjectURL(f);
    link(u);
    return () => URL.revokeObjectURL(u);
  }, [id, f]);
  useEffect(() => {
    set([]);
    warn("");
    wait(false);
    if (
      !f ||
      ["folderTree", "fileSizes"].includes(id) ||
      (id === "pdfKeyword" && !p.keyword.trim())
    )
      return;
    let live = true;
    wait(true);
    const timer = setTimeout(async () => {
      try {
        let list: Row[];
        if (id === "zipExplorer")
          list = (await zipEntries(f)).list.map((e) => ({
            name: e.path,
            size: e.size,
          }));
        else if (id === "silence") {
          const { spans, rate } = await quiet(f, p);
          list = spans.map(({ start, end }) => ({
            name:
              (start / rate).toFixed(2) +
              " – " +
              (end / rate).toFixed(2) +
              " s",
            start: start / rate,
            end: end / rate,
          }));
        } else list = (await matched(f, p)).map((n) => ({ name: "Page " + n }));
        if (live) set(list);
      } catch (e) {
        if (live) warn((e as Error).message);
      } finally {
        if (live) wait(false);
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [f, id, p.db, p.seconds, p.keyword, p.match]);
  const toggle = (i: number) =>
    update({
      values:
        rows
          .map((_, k) => k)
          .filter((k) => selected(p.values, k) !== (i === k))
          .join(",") || "none",
    });
  const canSelect = id === "zipExplorer" || id === "silence";
  const count = canSelect
    ? rows.filter((_, i) => selected(p.values, i)).length
    : 0;
  const sum = total(files);
  return (
    <div className="extra-list">
      {fields(s, (patch) =>
        update({
          ...patch,
          ...("seconds" in patch || "db" in patch ? { values: "all" } : {}),
        }),
      )}
      {id === "silence" && url && (
        <audio
          controls
          src={url}
          ref={audio}
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime >= until.current) {
              e.currentTarget.pause();
              until.current = Infinity;
            }
          }}
        />
      )}
      {f &&
        (id === "folderTree" ? (
          <pre>{tree(files, p.style)}</pre>
        ) : id === "fileSizes" ? (
          <>
            <strong>
              {files.length} files · {bytes(total(files))}
            </strong>
            {rank(files).map((file, i) => {
              const percent = (100 * file.size) / (sum || 1);
              return (
                <div key={i}>
                  <div className="extra-line">
                    <span>{file.webkitRelativePath || file.name}</span>
                    <small>
                      {bytes(file.size)} · {percent.toFixed(1)}%
                    </small>
                  </div>
                  <div className="size-line">
                    <div style={{ width: percent + "%" }} />
                  </div>
                </div>
              );
            })}
          </>
        ) : busy ? (
          <p role="status">Checking {f.name}…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : rows.length ? (
          <>
            <div className="extra-line">
              <strong>
                {canSelect ? count + " of " : ""}
                {rows.length}{" "}
                {id === "silence"
                  ? "pauses selected for trimming"
                  : id === "pdfKeyword"
                    ? "matching pages"
                    : "files selected"}
              </strong>
              {canSelect && (
                <button
                  type="button"
                  onClick={() =>
                    update({ values: count === rows.length ? "none" : "all" })
                  }
                >
                  {count === rows.length ? "Clear selection" : "Select all"}
                </button>
              )}
            </div>
            {id === "zipExplorer" && (
              <TextInput
                type="search"
                aria-label="Find in ZIP"
                placeholder="Filter by folder or filename"
                value={query}
                onChange={(e) => find(e.target.value)}
              />
            )}
            <div className="extra-rows">
              {rows.map((r, i) =>
                id === "zipExplorer" &&
                !r.name.toLowerCase().includes(query.toLowerCase()) ? null : (
                  <div className="extra-line" key={i}>
                    {canSelect && (
                      <button
                        type="button"
                        aria-label={"Select " + r.name}
                        aria-pressed={selected(p.values, i)}
                        onClick={() => toggle(i)}
                      >
                        {selected(p.values, i) ? "✓" : "+"}
                      </button>
                    )}
                    <span>{r.name}</span>
                    {r.size !== undefined && (
                      <>
                        <small>{bytes(r.size)}</small>
                        <button
                          aria-label={"Download " + r.name}
                          type="button"
                          onClick={async () => {
                            try {
                              const { out } = await zipEntries(f, String(i));
                              const a = document.createElement("a");
                              a.href = URL.createObjectURL(out[0]);
                              a.download = out[0].name;
                              a.click();
                              setTimeout(
                                () => URL.revokeObjectURL(a.href),
                                60000,
                              );
                            } catch (e) {
                              warn((e as Error).message);
                            }
                          }}
                        >
                          <Download size={17} />
                        </button>
                      </>
                    )}
                    {r.start !== undefined && (
                      <button
                        type="button"
                        onClick={() => {
                          if (audio.current) {
                            audio.current.currentTime = Math.max(
                              0,
                              r.start! - 0.6,
                            );
                            until.current = r.end! + 0.6;
                            void audio.current
                              .play()
                              .catch(() => warn("Cannot play this format."));
                          }
                        }}
                      >
                        <Play size={15} />
                        Listen
                      </button>
                    )}
                  </div>
                ),
              )}
            </div>
          </>
        ) : (
          <p>
            {id === "silence"
              ? "No pauses detected at this threshold."
              : id === "pdfKeyword" && p.keyword
                ? "No matches. For scans, try Searchable PDF first."
                : ""}
          </p>
        ))}
      <small>{spec(id).hint}</small>
    </div>
  );
}
export function ExtraEditor(props: Props) {
  if (props.files.length > 5000)
    return <p role="alert">Choose a folder with up to 5,000 files.</p>;
  return props.s.id === "versions" ? (
    <Versions {...props} />
  ) : (
    <Inspect {...props} />
  );
}
