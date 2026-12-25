import { useState, useEffect, useRef } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { run } from "./engine";
import { generates } from "./suite-catalog";
import type { Step } from "./tools";
import "./comparison.css";

// Never start expensive, irreversible or non-repeatable operations on each keystroke.
const onRequest = new Set(
  "text handOCR searchable pdfCompress render pdfCompare blank gray pdfA slides rawPhoto hdr cmyk profile htmlPDF htmlImage mdPDF docDiff wordPDF pdfWord excelPDF pdfExcel slidesPDF checksum duplicates unzip archive zip verifyPdf repair embedded makeApng makeWebp gif barcodeRead qrRead".split(
    " ",
  ),
);
const finalOnly = new Set("protect unlock secureZip uuid".split(" "));
export function previewMode(id: string) {
  if (finalOnly.has(id)) return "final";
  return onRequest.has(id) ||
    /^(v|a|g)[A-Z]/.test(id) ||
    ["trim", "videoSheet", "videoThumb", "vertical"].includes(id)
    ? "request"
    : "live";
}
function useLink(file?: Blob) {
  const [link, set] = useState<{ file: Blob; url: string }>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    set({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file && link?.file === file ? link.url : undefined;
}
const size = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(2) + " MB" : n.toLocaleString() + " bytes";
const isPdf = (f: File) =>
  f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImage = (f: File) =>
  f.type.startsWith("image/") ||
  /\.(jpe?g|png|gif|bmp|webp|avif|svg)$/i.test(f.name);
const isVideo = (f: File) => f.type.startsWith("video/");
const visualFile = (f: File) => isPdf(f) || isImage(f) || isVideo(f);
function seekFrame(video: HTMLVideoElement, frame?: number) {
  if (frame === undefined) return;
  video.pause();
  if (Number.isFinite(video.duration))
    video.currentTime = Math.max(
      0,
      Math.min(video.duration - 0.001, (video.duration * frame) / 100),
    );
}
function FileView({
  file,
  label,
  alt,
  frame,
  initialPage = 1,
}: {
  file: File;
  label: string;
  alt?: string;
  frame?: number;
  initialPage?: number;
}) {
  const clip = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (clip.current) seekFrame(clip.current, frame);
  }, [frame]);
  const [page, go] = useState(initialPage),
    [snapshot, set] = useState<{
      blob?: Blob;
      count?: number;
      text?: string;
      error?: boolean;
    }>({});
  const [dimensions, measure] = useState("");
  const pdf = isPdf(file);
  const image = isImage(file);
  const url = useLink(pdf ? snapshot.blob : file);
  useEffect(() => {
    go(initialPage);
    measure("");
  }, [file, initialPage]);
  useEffect(() => {
    let live = true;
    set({});
    async function load() {
      if (pdf) return (await import("./pdf")).pagePreview(file, page);
      if (file.size <= 5000000 && /\.(docx|xlsx|pptx|zip)$/i.test(file.name)) {
        let text = "";
        if (/\.docx$/i.test(file.name)) {
          text = await (await import("./suite-documents")).compareText(file);
        } else if (/\.xlsx$/i.test(file.name)) {
          const rows = await (
            await import("./suite-documents")
          ).sheetRows(file, "1");
          text = rows
            .slice(0, 20)
            .map((row) => row.slice(0, 10).join("\t"))
            .join("\n");
        } else if (/\.pptx$/i.test(file.name)) {
          const slides = (await (await import("./engine")).unzip(file))
            .filter((f) => /^slide\d+\.xml$/i.test(f.name))
            .sort((a, b) =>
              a.name.localeCompare(b.name, "en", { numeric: true }),
            );
          for (const slide of slides.slice(0, 5)) {
            const xml = new DOMParser().parseFromString(
              await slide.text(),
              "application/xml",
            );
            text +=
              Array.from(
                xml.getElementsByTagNameNS("*", "t"),
                (el) => el.textContent,
              ).join(" ") + "\n";
          }
        } else {
          const names: string[] = [];
          const { unzipSync } = await import("fflate");
          unzipSync(new Uint8Array(await file.arrayBuffer()), {
            filter: (entry) => {
              if (names.length < 50) names.push(entry.name);
              return false;
            },
          });
          text = names.join("\n");
        }
        return { text: text.slice(0, 4096) || file.name };
      }
      if (
        /^text\/|json|xml/.test(file.type) ||
        /\.(txt|csv|json|srt|md|css|js|html)$/i.test(file.name)
      )
        return {
          text:
            (await file.slice(0, 4096).text()) + (file.size > 4096 ? "…" : ""),
        };
      return {};
    }
    load().then(
      (v) => {
        if (live) set(v);
      },
      () => {
        if (live) set({ error: true });
      },
    );
    return () => {
      live = false;
    };
  }, [file, page, pdf]);
  return (
    <figure className="file-view">
      <figcaption>
        <b>{label}</b>
        <span>{file.name.split(".").pop()?.toUpperCase()}</span>
      </figcaption>
      <div className="file-stage">
        {snapshot.error ? (
          <small>Preview unavailable</small>
        ) : pdf || image ? (
          url ? (
            <img
              src={url}
              alt={alt || label + " · " + file.name}
              onLoad={(e) =>
                !pdf &&
                measure(
                  e.currentTarget.naturalWidth +
                    " × " +
                    e.currentTarget.naturalHeight +
                    " px",
                )
              }
              onError={() => set({ error: true })}
            />
          ) : (
            <small>Loading…</small>
          )
        ) : isVideo(file) ? (
          <video
            ref={clip}
            controls={frame === undefined}
            playsInline
            muted={frame !== undefined}
            src={url}
            preload={frame === undefined ? "metadata" : "auto"}
            onLoadedMetadata={({ currentTarget: video }) => {
              seekFrame(video, frame);
              measure(video.videoWidth + " × " + video.videoHeight + " px");
            }}
            onError={() => set({ error: true })}
          />
        ) : file.type.startsWith("audio/") ? (
          <audio
            controls
            src={url}
            preload="metadata"
            onLoadedMetadata={(e) =>
              measure(e.currentTarget.duration.toFixed(1) + " s")
            }
          />
        ) : snapshot.text !== undefined ? (
          <pre>{snapshot.text}</pre>
        ) : (
          <small>{file.name}</small>
        )}
      </div>
      {snapshot.count && snapshot.count > 1 ? (
        <div className="compare-pages">
          <button
            type="button"
            aria-label={label + " previous page"}
            disabled={page <= 1}
            onClick={() => go(page - 1)}
          >
            ‹
          </button>
          {page} / {snapshot.count}
          <button
            type="button"
            aria-label={label + " next page"}
            disabled={page >= snapshot.count}
            onClick={() => go(page + 1)}
          >
            ›
          </button>
        </div>
      ) : null}
      <small>
        {dimensions && dimensions + " · "}
        {size(file.size)}
      </small>
    </figure>
  );
}
export function Comparison({
  before,
  after,
  loading,
  error,
  alt,
  initialPage = 1,
}: {
  before?: File;
  after?: File;
  loading?: boolean;
  error?: string;
  alt?: string;
  initialPage?: number;
}) {
  const [sideBySide, setSide] = useState(false);
  const [split, setSplit] = useState(50);
  const comparable = before && after && visualFile(before) && visualFile(after);
  const sliding = comparable && !sideBySide;
  const [progress, scrub] = useState(0);
  const frame =
    sliding && (isVideo(before) || isVideo(after)) ? progress : undefined;
  return (
    <div className="comparison">
      {comparable && (
        <div className="compare-switch">
          {["Slider", "Side by side"].map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={sideBySide === !!i}
              onClick={() => setSide(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div
        className={sliding ? "compare-wipe" : "compare-grid"}
        style={{ "--split": split + "%" } as React.CSSProperties}
      >
        {before && (
          <FileView
            frame={frame}
            file={before}
            label="Before"
            initialPage={initialPage}
          />
        )}
        {after && (
          <FileView
            frame={frame}
            file={after}
            label="After"
            initialPage={initialPage}
            alt={alt}
          />
        )}
        {sliding && (
          <div className="wipe-control">
            <input
              type="range"
              aria-label="Reveal original"
              aria-valuetext={split + "% before, " + (100 - split) + "% after"}
              min="0"
              max="100"
              value={split}
              onChange={(e) => setSplit(+e.target.value)}
            />
            <span aria-hidden="true">
              <ChevronsLeftRight size={20} />
            </span>
          </div>
        )}
      </div>
      {frame !== undefined && (
        <label className="compare-time">
          Clip position{" "}
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => scrub(+e.target.value)}
          />
          {progress}%
        </label>
      )}
      {loading && <small role="status">Updating preview…</small>}
      {error && <small role="status">{error}</small>}
    </div>
  );
}
export function LivePreview({
  files,
  s,
  selected = 0,
  onlyAfter = false,
}: {
  files: File[];
  s: Step;
  selected?: number;
  onlyAfter?: boolean;
}) {
  const generated = generates(s.id) || !!s.p.data?.trim();
  const [copy, setCopy] = useState<{ file: File; label: string }>();
  const [inputIndex, select] = useState(0);
  const at = Math.max(0, Math.min(inputIndex, files.length - 1));
  const [outputIndex, selectOutput] = useState(0);
  const before = generated
    ? undefined
    : files[Math.min(at + selected, files.length - 1)];
  const mode = previewMode(s.id);
  const manual =
    mode === "request" ||
    files.length > 8 ||
    files.reduce((sum, f) => sum + f.size, 0) > 12000000;
  const [request, setRequest] = useState<{ files: File[]; s: Step }>();
  const enabled =
    mode !== "final" &&
    (!manual || (request?.s === s && request.files === files));
  const [result, set] = useState<{
    files: File[];
    s: Step;
    outputs?: File[];
    error?: string;
  }>();
  const current =
    result?.s === s && result.files === files ? result : undefined;
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!enabled || (!generated && !files.length)) return;
    let live = true;
    const timer = setTimeout(
      () => {
        queue.current = queue.current.then(async () => {
          if (!live) return;
          try {
            const outputs = await run(files, [s], () => {});
            if (live) {
              selectOutput(0);
              set({ files, s, outputs });
            }
          } catch (e) {
            if (live)
              set({
                files,
                s,
                error: e instanceof Error ? e.message : "Check the settings.",
              });
          }
        });
      },
      manual ? 0 : 300,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [enabled, files, s, manual, generated]);
  if (!generated && !files.length) return null;
  const out = current?.outputs;
  const index =
    out?.length === files.length
      ? Math.min(at + selected, out.length - 1)
      : outputIndex;
  const after = out?.[index];
  return (
    <div className="live-proof">
      {!generated && !onlyAfter && files.length > 1 && (
        <Pager label="Input" index={at} count={files.length} change={select} />
      )}
      {out && out.length > 1 && out.length !== files.length && (
        <Pager
          label="Result"
          index={index}
          count={out.length}
          change={selectOutput}
        />
      )}
      <Comparison
        before={onlyAfter && !after ? undefined : before}
        after={after}
        error={current?.error}
        loading={enabled && !current}
      />
      {after &&
        /^(text\/|application\/(json|x-ndjson|xml))/.test(after.type) && (
          <button
            type="button"
            className="pill"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(await after.text());
                setCopy({ file: after, label: "Copied" });
              } catch {
                setCopy({ file: after, label: "Clipboard unavailable" });
              }
            }}
          >
            {copy?.file === after ? copy.label : "Copy result"}
          </button>
        )}
      {mode === "final" ? (
        <small>Review the finished file after running this tool.</small>
      ) : (
        !enabled && (
          <button
            type="button"
            className="pill"
            onClick={() => setRequest({ files, s })}
          >
            Render preview
          </button>
        )
      )}
    </div>
  );
}
function Pager({
  label,
  index,
  count,
  change,
}: {
  label: string;
  index: number;
  count: number;
  change: (i: number) => void;
}) {
  return (
    <div className="compare-pages">
      <button
        type="button"
        aria-label={"Previous " + label}
        disabled={!index}
        onClick={() => change(index - 1)}
      >
        ‹
      </button>
      {label} {index + 1} / {count}
      <button
        type="button"
        aria-label={"Next " + label}
        disabled={index + 1 >= count}
        onClick={() => change(index + 1)}
      >
        ›
      </button>
    </div>
  );
}
