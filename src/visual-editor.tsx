import { ExtraEditor } from "./extras/ExtraEditor";
import { extraIds, shotEditors } from "./extras/catalog";
import { ScreenshotEditor } from "./screenshots/ScreenshotEditor";
import { workbench } from "./workbench";
import { PdfEditor } from "./PdfEditor";
import { chosen } from "./step-choices";
import { ColourWheel, SampleColour } from "./ColourWheel";
import { LivePreview, Comparison, previewMode } from "./Comparison";
import { MediaControls } from "./MediaControls";
import { Picker, TextInput, Slider } from "./Controls";
import {
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { X, Play, ArrowLeft, ArrowRight } from "lucide-react";
import {
  orderedTools,
  inputOrder,
  step,
  spec,
  type Step,
  type Params,
} from "./tools";
import { fileKind, supportsInput } from "./workflow";
import { run } from "./engine";
import { optional } from "./suite-catalog";
import { read } from "./image";
import "./visual-editor.css";

const crops = ["crop", "vCrop", "gCrop", "pdfCrop", "redact"];
const marks = ["watermark", "sign", "pdfMark", "vMark", "gText"];
const trims = ["trim", "aTrim"];
const effects = [
  "signClear",
  "stencil",
  "pixelArt",
  "social",
  "youtube",
  "meme",
  "avatar",
  "examPhoto",
  "examSign",
  "passport",
  "remove",
  "background",
  "padding",
  "invert",
  "histogram",
  "palette",
  "editor",
  "obscure",
  "scan",
  "rotate",
  "flip",
  "upscale",
  "resize",
];
const visualTools = new Set([
  ...orderedTools,
  ...crops,
  ...trims,
  ...marks,
  ...effects,
  "sample",
  "videoThumb",
  "vertical",
  "videoSheet",
  "subEdit",
  "sheetViewer",
  "perspective",
  "gEdit",
  "fill",
  "pdfEdit",
  "split",
  "organise",
  "pdfRotate",
  "aSpeed",
  "aVolume",
  "vSpeed",
  "vRotate",
  "vResize",
  "gResize",
  "vFrames",
]);
const playbackTools = [
  "aReverse",
  "aFade",
  "aNormal",
  "aMono",
  "aPitch",
  "aSilence",
  "aEq",
  "aTags",
  "aWave",
  "vReverse",
  "vBorder",
  "vSteady",
  "vLoop",
  "aConvert",
  "vConvert",
  "aCompress",
  "vCompress",
  "vAudio",
  "vMute",
];
export function hasEditor(id: string) {
  return visualTools.has(id) || playbackTools.includes(id);
}
// A visual editor is useful for inspecting a result even when there is
// nothing to decide. Only interrupt execution for unresolved choices.
const noDecision = new Set([
  "merge",
  "aMerge",
  "vMerge",
  "pdf",
  "split",
  "sheetViewer",
  "histogram",
  "invert",
  "palette",
  "compareImages",
  "pdfCompare",
  "docDiff",
  "remove",
  "signClear",
  "scan",
]);

export function reviewReason(s: Step): string | undefined {
  const { id, p } = s;
  if (!visualTools.has(id) || noDecision.has(id)) return;
  const defaults = step(id).p;
  const set = (key: string) => chosen(s, key) || p[key] !== defaults[key];
  if (marks.includes(id)) {
    if (!p.text.trim())
      return id === "sign"
        ? "Enter your signature and choose where to place it."
        : "Enter the text and choose where to place it.";
    if (
      id === "sign" &&
      !chosen(s, "position") &&
      !chosen(s, "leftPct") &&
      !chosen(s, "topPct")
    )
      return "Check the signature and its position on the page.";
    if (id === "vMark" || id === "gText") {
      if (!set("leftPct") && !set("topPct"))
        return "Choose where to place the text.";
    } else if (!set("position")) return "Choose where to place the text.";
    return;
  }
  if (crops.includes(id)) {
    const areaEdited = ["x", "y", "width", "height"].some((key) =>
      chosen(s, key),
    );
    if (id === "redact" && !areaEdited)
      return "Check which area to redact before continuing.";
    if (!areaEdited && !set("x") && !set("y"))
      return "Choose the area to keep.";
    return;
  }
  if (["resize", "gResize", "vResize"].includes(id)) {
    if (!set("width") && !set("height")) return "Choose the output size.";
    return;
  }
  if (trims.includes(id)) {
    // Loading a short clip can lower the suggested end time automatically.
    // Only fall back to comparing values for plans without tracked choices.
    if (
      !["start", "end"].some((key) => chosen(s, key, p[key] !== defaults[key]))
    )
      return "Choose the part to keep.";
    return;
  }
  if (!Object.keys(defaults).some(set))
    return "Check the settings for this step.";
}
type Edit = { s: Step; update: (patch: Params, source?: "metadata") => void };
const limits: Record<string, [number, number]> = {
  split: [0, 100],
  pitch: [-12, 12],
  bass: [-20, 20],
  mid: [-20, 20],
  treble: [-20, 20],
  lufs: [-60, -5],
  db: [-100, -1],
  brightness: [0, 300],
  contrast: [0, 300],
  saturation: [0, 300],
  sharpness: [0, 100],
  amount: [1, 100],
  opacity: [1, 100],
  tolerance: [0, 255],
  threshold: [0, 255],
  volume: [0, 400],
  leftPct: [0, 100],
  topPct: [0, 100],
};
function StepFields({
  s,
  update,
  visual = false,
  fileInput = false,
}: Edit & { visual?: boolean; fileInput?: boolean }) {
  const { id, p } = s;
  return (
    <div className="fields">
      {spec(id).fields.map(([k, label, , options]) => {
        if (
          (k === "data" && fileInput && !p.data && workbench.has(id)) ||
          k === "inputOrder" ||
          (visual && k === "cues") ||
          (k === "split" && p.mode !== "Split") ||
          k === "values"
        )
          return null;
        if (
          (k === "leftPct" || k === "topPct") &&
          p.position &&
          p.position !== "Custom"
        )
          return null;
        const edit = (value: string) => update({ [k]: value });
        if (["rate", "degrees", "axis"].includes(k) && options)
          return (
            <div
              key={k}
              className="rate-options"
              role="group"
              aria-label={k === "rate" ? "Playback speed" : label}
            >
              <strong>{label}</strong>
              <div>
                {options.map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={p[k] === value}
                    onClick={() => edit(value)}
                  >
                    {value}
                    {k === "rate" ? "×" : k === "degrees" ? "°" : ""}
                  </button>
                ))}
              </div>
            </div>
          );
        const secret = /password/i.test(k);
        return (
          <div key={k} className="tool-field">
            <label>
              {label}
              {["items", "cues", "data"].includes(k) ? (
                <textarea
                  className="control-text suite-text"
                  rows={
                    k === "items"
                      ? 4
                      : k === "data" && workbench.has(id)
                        ? 5
                        : 8
                  }
                  placeholder={
                    k === "data" ? workbench.get(id)?.sample : undefined
                  }
                  spellCheck={false}
                  value={p[k]}
                  onChange={(e) => edit(e.target.value)}
                />
              ) : options ? (
                <Picker
                  label={label}
                  value={p[k]}
                  onSelect={edit}
                  options={options.map((value) => ({
                    value,
                    label: value === "Compress everything" ? "Compress" : value,
                  }))}
                />
              ) : (
                <TextInput
                  type={secret ? "password" : "text"}
                  inputMode={
                    limits[k] ||
                    [
                      "x",
                      "y",
                      "width",
                      "height",
                      "page",
                      "quality",
                      "factor",
                      "start",
                      "end",
                      "scale",
                      "maxKB",
                      "minKB",
                      "fps",
                    ].includes(k)
                      ? "decimal"
                      : undefined
                  }
                  autoComplete={secret ? "new-password" : undefined}
                  value={p[k] ?? ""}
                  onChange={(e) => edit(e.target.value)}
                />
              )}
            </label>
            {["colour", "stroke"].includes(k) && (
              <details>
                <summary>Colour wheel</summary>
                <ColourWheel label={label} value={p[k]} change={edit} />
              </details>
            )}
            {["colour", "stroke"].includes(k) && (
              <div
                className="colour-row"
                role="group"
                aria-label={label + " presets"}
              >
                {[
                  "#ffffff",
                  "#171717",
                  "#ffe531",
                  "#f65775",
                  "#7550d9",
                  "#3980ed",
                  "#18a681",
                ].map((value) => (
                  <button
                    type="button"
                    aria-label={value}
                    key={value}
                    aria-pressed={p[k] === value}
                    style={{ background: value }}
                    onClick={() => edit(value)}
                  />
                ))}
              </div>
            )}
            {visual && limits[k] && (
              <Slider
                aria-label={label + " slider"}
                min={limits[k][0]}
                max={limits[k][1]}
                value={p[k]}
                onChange={(e) => edit(e.target.value)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function useURL(blob?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!blob) {
      set("");
      return;
    }
    const value = URL.createObjectURL(blob);
    set(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return url;
}
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
function Waveform({
  file,
  onReady,
}: {
  file: File;
  onReady?: (ready: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (file.size > 15000000 || !window.OfflineAudioContext) return;
    let gone = false;
    async function draw() {
      const audio = await new OfflineAudioContext(1, 1, 11025).decodeAudioData(
        await file.arrayBuffer(),
      );
      if (gone) return;
      onReady?.(true);
      const data = audio.getChannelData(0),
        ctx = ref.current!.getContext("2d")!;
      ctx.fillStyle = "#6550aa";
      for (let x = 0; x < 320; x++) {
        let peak = 0;
        for (
          let j = Math.floor((data.length * x) / 320);
          j < (data.length * (x + 1)) / 320;
          j++
        )
          peak = Math.max(peak, Math.abs(data[j]));
        ctx.fillRect(x * 3, 75 - peak * 72, 2, Math.max(2, peak * 144));
      }
    }
    draw().catch(() => {});
    return () => {
      gone = true;
    };
  }, [file, onReady]);
  return <canvas ref={ref} width="960" height="150" aria-hidden="true" />;
}

function Filmstrip({ url, duration }: { url: string; duration: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    let frame = 0;
    const seek = () => {
      video.currentTime = ((frame + 0.5) * duration) / 10;
    };
    video.onloadedmetadata = seek;
    video.onseeked = () => {
      const w = video.videoWidth,
        h = video.videoHeight;
      const scale = Math.min(w / 120, h / 80);
      if (!scale) return;
      ctx.drawImage(
        video,
        (w - 120 * scale) / 2,
        (h - 80 * scale) / 2,
        120 * scale,
        80 * scale,
        frame * 120,
        0,
        120,
        80,
      );
      if (++frame < 10) seek();
    };
    video.src = url;
    return () => {
      video.onseeked = video.onloadedmetadata = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [url, duration]);
  return <canvas ref={ref} width={1200} height={80} aria-hidden="true" />;
}

function Scale({ original, s, update }: { original: number } & Edit) {
  const max = s.id === "resize" ? 16384 : 4096;
  const change = (value: number) =>
    update({
      width: String(clamp(value, 2, max)),
      ...(s.id === "resize" ? { height: "0" } : {}),
    });
  return (
    <span className="size-control">
      <span>Resize proportionally</span>
      <Slider
        aria-label="Scale width"
        value={+s.p.width || original}
        min={2}
        max={Math.min(max, Math.max(original * 2, +s.p.width || 0))}
        onChange={(e) => change(+e.target.value)}
      />
      <button type="button" onClick={() => change(original)}>
        Original size
      </button>
    </span>
  );
}

function Playback({ file, s, update }: { file: File } & Edit) {
  const url = useURL(file),
    ref = useRef<HTMLMediaElement | null>(null);
  const [duration, setDuration] = useState(0),
    [width, setWidth] = useState(0),
    [time, setTime] = useState(0),
    [error, setError] = useState("");

  const [selection, setSelection] = useState(false);
  const [waveformReady, setWaveformReady] = useState(false);
  const { p, id } = s;
  const audio = fileKind(file) === "audio",
    trim = trims.includes(id);
  const context = useRef<AudioContext | null>(null),
    gain = useRef<GainNode | null>(null);
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.playbackRate = Number(p.rate) || 1;
    if (gain.current)
      gain.current.gain.value = clamp(+p.volume || 0, 0, 400) / 100;
  }, [p.rate, p.volume, url]);
  function play() {
    if (id !== "aVolume" || !ref.current) return;
    try {
      if (!context.current) {
        const ctx = (context.current = new AudioContext());
        gain.current = ctx.createGain();
        gain.current.gain.value = clamp(+p.volume || 0, 0, 400) / 100;
        ctx
          .createMediaElementSource(ref.current)
          .connect(gain.current)
          .connect(ctx.destination);
      }
      void context.current.resume();
    } catch {
      setError("This browser can’t play the adjusted volume.");
    }
  }
  const start = clamp(+p.start || 0, 0, duration),
    end = clamp(+p.end || 0, 0, duration);
  useEffect(() => {
    if (!selection) return;
    const el = ref.current!;
    let lastTime = el.currentTime;
    let lastProgress = performance.now();
    function stopAtEnd() {
      if (el.currentTime !== lastTime) {
        lastTime = el.currentTime;
        lastProgress = performance.now();
      } else if (performance.now() - lastProgress > 3000) {
        el.pause();
        setSelection(false);
        setError(
          "Playback stalled. Check your audio output or enter the times directly.",
        );
        return;
      }
      if (el.currentTime >= end) {
        el.pause();
        el.currentTime = end;
        setSelection(false);
      }
    }
    const timer = window.setInterval(stopAtEnd, 20);
    return () => window.clearInterval(timer);
  }, [selection, end]);
  const props = {
    src: url || undefined,
    onPlay: play,
    onError: () =>
      setError(
        "This browser can’t play this format. You can still enter exact values.",
      ),
    onDurationChange: () => {
      const length = ref.current?.duration;
      if (length && Number.isFinite(length)) setDuration(length);
    },
    onLoadedMetadata: () => {
      const el = ref.current!;
      if (el instanceof HTMLVideoElement) setWidth(el.videoWidth);
      if (Number.isFinite(el.duration)) {
        setDuration(el.duration);
        if (trim && p.end === step(id).p.end && +p.end > el.duration)
          update(
            { end: String(Math.floor(el.duration * 1000) / 1000) },
            "metadata",
          );
      } else if (trim)
        setError(
          "Duration unknown. Enter start and end times below or use a seekable clip.",
        );
      el.playbackRate = Number(p.rate) || 1;
    },
    onTimeUpdate: () => {
      const el = ref.current!;
      setTime(el.currentTime);
    },
    onPause: () => {
      setSelection(false);
    },
  };
  const media = audio ? (
    <audio
      {...props}
      ref={(el) => {
        ref.current = el;
      }}
    />
  ) : (
    <video
      {...props}
      playsInline
      muted={id === "vMute"}
      ref={(el) => {
        ref.current = el;
      }}
      style={
        id === "vResize" && width
          ? { width: clamp(+p.width || width, 1, width) + "px" }
          : id === "vRotate"
            ? {
                transform:
                  "rotate(" +
                  p.degrees +
                  "deg) scale(" +
                  (p.degrees === "180" ? 1 : 0.6) +
                  ")",
              }
            : undefined
      }
    />
  );
  const grip = useRef<string | null>(null);
  function adjust(e: PointerEvent<HTMLDivElement>) {
    if (e.type === "pointerdown") {
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current = (e.target as HTMLElement).dataset.grip || null;
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at = clamp((e.clientX - rect.left) / rect.width, 0, 1) * duration;
    const k =
      grip.current ??
      (Math.abs(at - start) < Math.abs(at - end) ? "start" : "end");
    grip.current = k;
    seek(
      k,
      k === "start"
        ? clamp(at, 0, Math.max(0, end - 0.01))
        : clamp(at, Math.min(duration, start + 0.01), duration),
    );
  }
  function seek(k: string, value: number) {
    const el = ref.current!;
    el.pause();
    el.currentTime = value;
    update({ [k]: String(+value.toFixed(3)) });
  }
  return (
    <div className="playback">
      {audio && !trim && (
        <div className="seek-audio" hidden={!waveformReady}>
          <Waveform file={file} onReady={setWaveformReady} />
          {waveformReady && duration > 0 && (
            <>
              <i style={{ left: (100 * time) / duration + "%" }} />
              <Slider
                aria-label="Playback position"
                min="0"
                max={duration}
                step=".01"
                value={time}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  ref.current!.currentTime = value;
                  setTime(value);
                }}
              />
            </>
          )}
        </div>
      )}
      <div className="media-player">
        {media}
        <MediaControls
          media={ref}
          video={!audio}
          silent={id === "vMute"}
          editingVolume={id === "aVolume"}
          waveform={audio && !trim && waveformReady && duration > 0}
        />
      </div>
      {error && <p role="status">{error}</p>}
      {id === "vFrames" && duration > 0 && (
        <p>
          About {Math.ceil(duration * (+p.fps || 0))} frames at {p.fps} fps ·
          120 max
        </p>
      )}
      {id === "vResize" && width > 0 && (
        <p>
          <Scale original={width} s={s} update={update} />
        </p>
      )}
      {trim &&
        duration > 0 &&
        (!p.start.trim() ||
          !(+p.end <= duration && +p.start >= 0 && +p.start < +p.end)) && (
          <p data-field-error role="status">
            Choose a start before the end, within {duration.toFixed(2)} seconds.
          </p>
        )}
      {duration > 0 && trim && (
        <>
          <div
            className="trim-track"
            style={
              {
                "--begin": (start / duration) * 100 + "%",
                "--finish": (end / duration) * 100 + "%",
              } as React.CSSProperties
            }
            onPointerDown={adjust}
            onPointerMove={adjust}
          >
            {audio ? (
              <Waveform file={file} />
            ) : (
              <Filmstrip url={url} duration={duration} />
            )}
            <div
              className="trim-window"
              style={{
                left: (start / duration) * 100 + "%",
                width: (Math.max(0, end - start) / duration) * 100 + "%",
              }}
            >
              <span data-grip="start" />
              <span data-grip="end" />
            </div>
            <i style={{ left: (time / duration) * 100 + "%" }} />
          </div>
          <div className="trim-times">
            {["start", "end"].map((k) => (
              <div key={k}>
                <button
                  onClick={() => seek(k, ref.current!.currentTime)}
                  title="Use current playback time"
                >
                  Set {k}
                </button>
                <Slider
                  aria-label={"Trim " + k}
                  min={0}
                  max={duration}
                  step=".01"
                  value={k === "start" ? start : end}
                  onChange={(e) => seek(k, +e.target.value)}
                />
                <output>{(k === "start" ? start : end).toFixed(2)}s</output>
              </div>
            ))}
          </div>
          <button
            className="listen"
            disabled={start >= end}
            onClick={() => {
              const el = ref.current!;
              el.currentTime = start;
              setError("");
              setSelection(true);
              void el.play().catch(() => {
                setSelection(false);
                setError("Playback unavailable.");
              });
            }}
          >
            <Play size={15} /> Play selection ·{" "}
            {Math.max(0, end - start).toFixed(2)}s
          </button>
        </>
      )}
    </div>
  );
}
type PageInfo = Awaited<ReturnType<typeof import("./pdf").pagePreview>>;
function CaptionPreview({ w, h, p }: { w: number; h: number; p: Params }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, w, h);
    if (!p.text || w * h > 8400000) return;
    let stale = false;
    import("./animation")
      .then((m) => {
        if (!stale) m.caption(c, p);
      })
      .catch(() => {
        /* Numeric fields may be temporarily incomplete. */
      });
    return () => {
      stale = true;
    };
  }, [w, h, p]);
  return (
    <canvas
      className="caption-preview"
      aria-hidden="true"
      ref={ref}
      width={w}
      height={h}
    />
  );
}
function Surface({
  file,
  index,
  s,
  update,
}: { file: File; index: number } & Edit) {
  const { id, p } = s,
    kind = fileKind(file),
    pdf = kind === "pdf",
    video = kind === "video",
    crop = crops.includes(id),
    place = marks.includes(id) || id === "pdfEdit";
  const [page, setPage] = useState(1),
    [info, setInfo] = useState<PageInfo>(),
    [output, setOutput] = useState<File>(),
    [error, setError] = useState("");
  const [dims, setDims] = useState([0, 0]);
  const [w, h] = dims;
  const single = useMemo(() => [file], [file]);
  const simple = (effects.includes(id) || id === "pdfRotate") && kind !== "gif";
  const [originalWidth, setOriginalWidth] = useState(0);
  useEffect(() => {
    if (id !== "resize") return;
    const image = new Image(),
      url = URL.createObjectURL(file);
    image.onload = () => setOriginalWidth(image.naturalWidth);
    image.src = url;
    return () => {
      image.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [file, id]);
  const clip = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [ratio, setRatio] = useState("Free");
  const [custom, setCustom] = useState(["3", "2"]);
  const parts = ratio === "Custom" ? custom : ratio.split(":");
  const aspect = +parts[0] / +parts[1];
  const locked = Number.isFinite(aspect) && aspect > 0;
  function fit(value: string, values = custom) {
    setRatio(value);
    if (value === "Free") return;
    const [a, b] = value === "Custom" ? values : value.split(":");
    if (!(+a > 0 && +b > 0 && Number.isFinite(+a / +b))) return;
    const width = clamp(Math.round(h * (+a / +b)), 1, w);
    const height = clamp(Math.round(w * (+b / +a)), 1, h);
    update({
      width: String(width),
      height: String(height),
      x: String(Math.floor((w - width) / 2)),
      y: String(Math.floor((h - height) / 2)),
    });
  }
  const drag = useRef<{
    x: number;
    y: number;
    move: boolean;
    left: number;
    top: number;
  } | null>(null);
  const [placing, setPlacing] = useState<{ x: number; y: number } | null>(null);
  const number = p.page ? +p.page : page;
  const url = useURL(simple ? undefined : pdf ? info?.blob : (output ?? file));
  const [compare, setCompare] = useState(false);
  const sample = id === "sample",
    overlay = id === "gText" || id === "vMark";
  const [sampled, setSampled] = useState("");
  const [sampleCanvas, setSampleCanvas] = useState<CanvasRenderingContext2D>();
  useEffect(() => {
    if (!sample) return;
    let gone = false;
    read(file)
      .then((c) => {
        if (!gone) setSampleCanvas(c);
      })
      .catch(() => {
        if (!gone) setError("Could not read this image.");
      });
    return () => {
      gone = true;
    };
  }, [file, sample]);
  useEffect(() => {
    if (!sampleCanvas) return;
    const x = Number(p.x),
      y = Number(p.y);
    if (
      x < 0 ||
      y < 0 ||
      x >= sampleCanvas.canvas.width ||
      y >= sampleCanvas.canvas.height ||
      !Number.isInteger(x) ||
      !Number.isInteger(y)
    ) {
      setSampled("");
      return;
    }
    const data = sampleCanvas.getImageData(x, y, 1, 1).data;
    setSampled(
      "#" +
        Array.from(data.slice(0, 3), (v) =>
          v.toString(16).padStart(2, "0"),
        ).join(""),
    );
  }, [sampleCanvas, p.x, p.y]);
  useEffect(() => {
    if (simple) return;
    let gone = false;
    async function render() {
      let out = file;
      if (
        id !== "videoThumb" &&
        !overlay &&
        !sample &&
        id !== "fill" &&
        !orderedTools.includes(id) &&
        !crop &&
        kind !== "gif" &&
        !(pdf && ["split", "organise"].includes(id)) &&
        (!place || p.text.trim())
      ) {
        [out] = await run([file], [s], () => {});
      }
      if (gone) return;
      if (pdf) {
        const preview = await (
          await import("./pdf")
        ).pagePreview(out as File, number);
        if (!gone) {
          setInfo(preview);
          setOutput(out);
        }
      } else setOutput(out);
      if (!gone) setError("");
    }
    const timer = setTimeout(
      () =>
        render().catch(() => {
          if (!gone) setError("Check the settings or choose another file.");
        }),
      160,
    );
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [file, s, number, pdf, crop, kind, place]);
  function pointer(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp((e.clientX - rect.left) / rect.width, 0, 1),
      y = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    if (e.type === "pointerdown") {
      e.currentTarget.setPointerCapture(e.pointerId);
      const target = e.target as HTMLElement;
      const corner = target.dataset.corner;
      drag.current = {
        x: corner ? (+p.x + (corner.endsWith("l") ? +p.width : 0)) / w : x,
        y: corner ? (+p.y + (corner.startsWith("t") ? +p.height : 0)) / h : y,
        move: target.classList.contains("crop-box"),
        left: +p.x,
        top: +p.y,
      };
    }
    const origin = drag.current;
    if (!origin) return;
    if (sample && w && h) {
      update({
        x: String(Math.min(w - 1, Math.floor(x * w))),
        y: String(Math.min(h - 1, Math.floor(y * h))),
      });
      return;
    }
    if (place) setPlacing({ x, y });
    if (crop && w && h) {
      if (origin.move)
        update({
          x: String(
            clamp(
              Math.round(origin.left + (x - origin.x) * w),
              0,
              w - +p.width,
            ),
          ),
          y: String(
            clamp(
              Math.round(origin.top + (y - origin.y) * h),
              0,
              h - +p.height,
            ),
          ),
        });
      else if (e.type === "pointermove") {
        const ax = Math.round(origin.x * w),
          ay = Math.round(origin.y * h);
        const dx = x * w - ax,
          dy = y * h - ay;
        let width = Math.abs(dx),
          height = Math.abs(dy);
        if (locked) {
          width = Math.min(
            Math.max(width, height * aspect),
            dx < 0 ? ax : w - ax,
            (dy < 0 ? ay : h - ay) * aspect,
          );
          height = width / aspect;
        }
        const cw = clamp(Math.round(width), 1, w),
          ch = clamp(Math.round(height), 1, h);
        update({
          x: String(clamp(dx < 0 ? ax - cw : ax, 0, w - cw)),
          y: String(clamp(dy < 0 ? ay - ch : ay, 0, h - ch)),
          width: String(cw),
          height: String(ch),
        });
      }
    } else if (id === "pdfEdit" && info) {
      const v = info.viewport;
      const [a, b] = v.convertToPdfPoint(x * v.width, y * v.height);
      update({ x: String(Math.floor(a)), y: String(Math.floor(b)) });
    } else if (overlay) {
      update({
        leftPct: String(Math.round(x * 100)),
        topPct: String(Math.round(y * 100)),
      });
    } else if (place) {
      let a = x,
        b = y;
      if (pdf && info) {
        const v = info.viewport;
        const [px, py] = v.convertToPdfPoint(x * v.width, y * v.height);
        a = (px - v.viewBox[0]) / (v.viewBox[2] - v.viewBox[0]);
        b = 1 - (py - v.viewBox[1]) / (v.viewBox[3] - v.viewBox[1]);
      }
      update({
        position: "Custom",
        leftPct: String(Math.round(a * 100)),
        topPct: String(Math.round(b * 100)),
      });
    }
  }
  useEffect(() => {
    if (
      id === "videoThumb" &&
      clip.current &&
      duration &&
      +p.time >= 0 &&
      +p.time < duration
    )
      clip.current.currentTime = +p.time;
  }, [id, p.time, duration]);
  const changePage = (n: number) =>
    p.page ? update({ page: String(n) }) : setPage(n);
  const valid =
    +p.width > 0 &&
    +p.height > 0 &&
    +p.x >= 0 &&
    +p.y >= 0 &&
    +p.width + +p.x <= w &&
    +p.height + +p.y <= h;
  if (simple)
    return (
      <>
        <LivePreview files={single} s={s} />
        {id === "resize" && originalWidth > 0 && (
          <Scale original={originalWidth} s={s} update={update} />
        )}
      </>
    );
  const comparable =
    !crop &&
    !sample &&
    !overlay &&
    !video &&
    !orderedTools.includes(id) &&
    !["fill", "split", "organise"].includes(id) &&
    kind !== "gif";
  const comparing = comparable && (!place || compare);
  return (
    <>
      {comparable && place && (
        <div className="compare-switch">
          <button
            type="button"
            aria-pressed={!compare}
            onClick={() => setCompare(false)}
          >
            Position text
          </button>
          <button
            type="button"
            aria-pressed={compare}
            onClick={() => setCompare(true)}
          >
            Compare
          </button>
        </div>
      )}
      {comparing && (
        <Comparison
          before={file}
          initialPage={number}
          after={error ? undefined : output}
          loading={!error && !output}
        />
      )}
      <div
        className="preview-pad"
        hidden={comparing}
        style={comparing ? { display: "none" } : undefined}
      >
        <div
          className="visual-surface"
          data-interactive={crop || place || sample}
          onPointerDown={crop || place || sample ? pointer : undefined}
          onPointerMove={pointer}
          onLostPointerCapture={() => {
            drag.current = null;
            setPlacing(null);
          }}
        >
          {url &&
            (video ? (
              <video
                src={url}
                ref={clip}
                onDurationChange={(e) => {
                  if (Number.isFinite(e.currentTarget.duration))
                    setDuration(e.currentTarget.duration);
                }}
                muted
                playsInline
                onLoadedMetadata={(e) =>
                  setDims([
                    e.currentTarget.videoWidth,
                    e.currentTarget.videoHeight,
                  ])
                }
                onError={() =>
                  setError(
                    "This browser can’t show this video. Enter the crop dimensions below.",
                  )
                }
              />
            ) : (
              <img
                style={
                  id === "gResize"
                    ? { width: clamp(+p.width || 320, 2, 4096) }
                    : undefined
                }
                draggable={false}
                src={url}
                alt="Image being edited"
                onLoad={(e) =>
                  setDims([
                    pdf && info
                      ? Math.ceil(info.viewport.width)
                      : e.currentTarget.naturalWidth,
                    pdf && info
                      ? Math.ceil(info.viewport.height)
                      : e.currentTarget.naturalHeight,
                  ])
                }
                onError={() => setError("This browser can’t display the file.")}
              />
            ))}
          {overlay && w > 0 && <CaptionPreview w={w} h={h} p={p} />}
          {sample && sampled && (
            <span
              className="placement-target"
              style={{
                background: sampled,
                left: ((+p.x + 0.5) * 100) / w + "%",
                top: ((+p.y + 0.5) * 100) / h + "%",
              }}
            />
          )}
          {placing && (
            <span
              className="placement-target"
              aria-hidden="true"
              style={{
                left: placing.x * 100 + "%",
                top: placing.y * 100 + "%",
              }}
            />
          )}
          {crop && valid && (
            <div
              className="crop-box"
              style={{
                left: (+p.x / w) * 100 + "%",
                top: (+p.y / h) * 100 + "%",
                width: (+p.width / w) * 100 + "%",
                height: (+p.height / h) * 100 + "%",
              }}
            >
              {["tl", "tr", "bl", "br"].map((c) => (
                <i key={c} data-corner={c} />
              ))}
            </div>
          )}
        </div>
      </div>
      {error && <p role="status">{error}</p>}
      {video && duration > 0 && (
        <label>
          Choose a frame
          <Slider
            min={0}
            max={id === "videoThumb" ? Math.max(0, duration - 0.01) : duration}
            step={0.01}
            value={id === "videoThumb" ? p.time : undefined}
            defaultValue={0}
            onChange={(e) => {
              if (clip.current) clip.current.currentTime = +e.target.value;
              if (id === "videoThumb") update({ time: e.target.value });
            }}
          />
        </label>
      )}
      {id === "gResize" && w > 0 && (
        <Scale original={w} s={s} update={update} />
      )}
      {crop && w > 0 && (
        <>
          <div className="crop-actions" role="group" aria-label="Aspect ratio">
            {["Free", "1:1", "4:3", "16:9", "9:16", "Custom"].map((v) => (
              <button key={v} aria-pressed={ratio === v} onClick={() => fit(v)}>
                {v}
              </button>
            ))}
            <button
              onClick={() => {
                setRatio("Free");
                update({ x: "0", y: "0", width: String(w), height: String(h) });
              }}
            >
              Full frame
            </button>
          </div>
          {ratio === "Custom" && (
            <div className="custom-ratio">
              {custom.map((v, i) => (
                <label key={i}>
                  {i ? "Ratio height" : "Ratio width"}
                  <TextInput
                    type="number"
                    min="1"
                    value={v}
                    onChange={(e) => {
                      const next = custom.slice();
                      next[i] = e.target.value;
                      setCustom(next);
                      fit("Custom", next);
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          <p>
            Drag a corner to resize, or drag inside to move. Source {w} × {h}{" "}
            {pdf ? "pt." : "px."}
          </p>
          {!valid && (
            <p data-field-error role="status">
              {id === "redact"
                ? "Draw a rectangle over the content to remove."
                : "Draw a crop inside the frame or choose Full frame."}
            </p>
          )}
        </>
      )}
      {sample && (
        <p className="sample-value">
          <i style={{ background: sampled }} />
          {sampled || "Choose a pixel inside the image"}
        </p>
      )}
      {sample && sampled && <SampleColour key={sampled} value={sampled} />}
      {place && !comparing && <p>Click or drag to position the text.</p>}
      {info && !comparing && (
        <div className="page-controls">
          <button
            aria-label="Previous page"
            disabled={number <= 1}
            onClick={() => changePage(number - 1)}
          >
            <ArrowLeft size={17} />
          </button>
          Page {number} of {info.count}
          <button
            aria-label="Next page"
            disabled={number >= info.count}
            onClick={() => changePage(number + 1)}
          >
            <ArrowRight size={17} />
          </button>
          {id === "split" && (
            <button
              onClick={() =>
                update({
                  pages:
                    p.pages === "all"
                      ? String(number)
                      : [
                          ...new Set([...p.pages.split(","), String(number)]),
                        ].join(","),
                })
              }
            >
              Select page
            </button>
          )}
          {id === "organise" && (
            <button
              onClick={() =>
                update({
                  order: [p.order, index + 1 + ":" + number]
                    .filter(Boolean)
                    .join(","),
                })
              }
            >
              Append page
            </button>
          )}
        </div>
      )}
    </>
  );
}

export type Editing = {
  files: File[];
  index: number;
  step: Step;
  reason: string;
  resume: (value: Step | null) => void;
};
export function VisualEditor({
  editing,
  finish,
}: {
  editing: Editing;
  finish: (s: Step | null) => void;
}) {
  const { files, step: initial } = editing;
  const [s, set] = useState(initial);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const [warning, warn] = useState("");
  function apply() {
    const error = dialog.current?.querySelector("[data-field-error]");
    if (error) {
      error.scrollIntoView({ block: "center" });
      warn(error.textContent || "Check the settings.");
      return;
    }
    const missing = spec(s.id).fields.find(
      ([key]) => !optional(s.id, key) && !s.p[key]?.trim(),
    );
    if (missing) {
      warn(missing[1] + " is required.");
      return;
    }
    finish(s);
  }
  const update = (patch: Params) => {
    warn("");
    set((prev) => ({ ...prev, p: { ...prev.p, ...patch } }));
  };
  const { label, Icon } = spec(s.id);
  return (
    <dialog
      ref={dialog}
      className="visual-dialog"
      aria-labelledby="edit-title"
      onCancel={(e) => {
        e.preventDefault();
        finish(null);
      }}
    >
      <header>
        <Icon size={23} />
        <h2 id="edit-title">{label}</h2>
        <button aria-label="Close editor" onClick={() => finish(null)}>
          <X size={20} />
        </button>
      </header>
      <p role="status">
        Step {editing.index + 1} · {editing.reason}
      </p>
      <EditorBody files={files} s={s} update={update} />
      {warning && <p role="status">{warning}</p>}
      <div className="edit-bar">
        <button onClick={() => finish(null)}>Stop</button>
        <button className="primary" onClick={apply}>
          Continue
        </button>
      </div>
    </dialog>
  );
}

// Keep the current tool interactive while its own settings change. Only earlier
// steps contribute to the file this tool receives.
export function InlineEditor({
  files,
  steps,
  index,
  update,
  active = true,
  upload,
  capture,
}: {
  upload?: () => void;
  capture?: (file: File) => void;
  active?: boolean;
  files: File[];
  steps: Step[];
  index: number;
  update: Edit["update"];
}) {
  const s = steps[index];
  const prefix = JSON.stringify(steps.slice(0, index));
  const visual = active && hasEditor(s.id);
  const [approved, approve] = useState<{ files: File[]; prefix: string }>();
  // Trim needs the actual upstream duration and frames. Prepare small clips
  // when the editor is opened, without rendering every collapsed step.
  const timeline = trims.includes(s.id);
  const autoTimeline =
    timeline &&
    files.length === 1 &&
    files[0].size <= 12000000 &&
    steps
      .slice(0, index)
      .every(
        ({ id }) =>
          previewMode(id) === "live" ||
          trims.includes(id) ||
          playbackTools.includes(id) ||
          [
            "vRotate",
            "vResize",
            "vCrop",
            "vSpeed",
            "aSpeed",
            "aVolume",
            "vMark",
            "vertical",
          ].includes(id),
      );
  const wait =
    index > 0 &&
    !autoTimeline &&
    (steps.slice(0, index).some((step) => previewMode(step.id) !== "live") ||
      files.length > 8 ||
      files.reduce((sum, f) => sum + f.size, 0) > 12000000) &&
    (approved?.files !== files || approved.prefix !== prefix);
  const [generated, setGenerated] = useState<{
    files: File[];
    prefix: string;
    batch?: File[];
    error?: string;
  }>();
  useEffect(() => {
    if (
      !active ||
      !index ||
      wait ||
      (generated?.files === files &&
        generated.prefix === prefix &&
        generated.batch)
    )
      return;
    let stale = false;
    const timer = setTimeout(() => {
      run(files, JSON.parse(prefix), () => {}).then(
        (batch) => {
          if (!stale) setGenerated({ files, prefix, batch });
        },
        (e) => {
          if (!stale) setGenerated({ files, prefix, error: e.message });
        },
      );
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [files, prefix, active, index, wait]);
  const result =
    generated?.files === files && generated.prefix === prefix
      ? generated
      : null;
  const batch = index ? result?.batch : files;
  if (shotEditors.has(s.id) && batch && active)
    return (
      <ScreenshotEditor
        toolId={s.id}
        files={batch}
        p={s.p}
        update={update}
        upload={index ? undefined : upload}
        capture={index ? undefined : capture}
        cropEditor={(crop, patch) => (
          <GenericEditorBody
            files={batch}
            s={step("crop", crop)}
            update={patch}
          />
        )}
      />
    );
  if (
    extraIds.has(s.id) &&
    !shotEditors.has(s.id) &&
    s.id !== "beautify" &&
    batch &&
    active
  )
    return (
      <ExtraEditor
        files={batch}
        s={s}
        update={update}
        fields={(item, patch) => <StepFields s={item} update={patch} />}
      />
    );
  const example = workbench.get(s.id)?.sample;
  if (
    !visual ||
    !batch?.length ||
    !batch.every((file) => supportsInput(s.id, fileKind(file)))
  ) {
    return (
      <div className="basic-fields">
        {active && !visual && batch && <LivePreview files={batch} s={s} />}
        {active && wait && (
          <>
            {timeline && (
              <p>
                The timeline uses the result of the earlier steps. Prepare it
                here to trim the processed clip.
              </p>
            )}
            <button
              className="pill"
              type="button"
              onClick={() => approve({ files, prefix })}
            >
              {timeline ? "Prepare trim timeline" : "Preview previous steps"}
            </button>
          </>
        )}
        {active && !wait && (visual || !batch) && files.length > 0 && (
          <p role="status">
            {index && !result
              ? timeline
                ? "Preparing the trim timeline from earlier steps…"
                : "Preparing the file from the previous step…"
              : result?.error || "This tool needs a different file type."}
          </p>
        )}
        {example && !index && !files.length && !s.p.data && (
          <button
            className="pill"
            type="button"
            onClick={() => update({ data: example })}
          >
            Try an example
          </button>
        )}
        {!shotEditors.has(s.id) && (
          <StepFields
            s={s}
            update={update}
            visual={visual}
            fileInput={!!index || !!files.length}
          />
        )}
        <p>{spec(s.id).hint}</p>
      </div>
    );
  }
  return <EditorBody files={batch} s={s} update={update} />;
}
function EditorBody(props: { files: File[] } & Edit) {
  if (
    ["merge", "split"].includes(props.s.id) &&
    props.files.every((file) => fileKind(file) === "pdf")
  )
    return <PdfEditor {...props} />;
  return <GenericEditorBody {...props} />;
}
function GenericEditorBody({ files, s, update }: { files: File[] } & Edit) {
  const [selected, select] = useState(0);
  const index = Math.min(selected, files.length - 1);
  const file = files[index],
    kind = fileKind(file);
  const ordered = orderedTools.includes(s.id);
  const order = ordered ? inputOrder(s.p.inputOrder, files.length) : null;
  function move(at: number, delta: number) {
    if (!order) return;
    const copy = order.slice();
    const [item] = copy.splice(at, 1);
    copy.splice(at + delta, 0, item);
    select(item);
    update({ inputOrder: copy.map((i) => i + 1).join(",") });
  }
  const fileKey = [index, file.name, file.size, file.lastModified].join("-");
  const combined =
    ["collage", "compareImages", "sprite", "stitch", "photoSheet"].includes(
      s.id,
    ) && files.length >= 2;
  const playing =
    s.id !== "videoThumb" &&
    ["audio", "video"].includes(kind) &&
    !crops.includes(s.id) &&
    s.id !== "vMark";
  return (
    <div className="edit-content" data-tool-kind={s.id}>
      <div className="visual-preview">
        {files.length > 1 && !ordered ? (
          <label>
            Editing one file · Changes apply to all
            <Picker
              label="Choose file"
              value={String(index)}
              onSelect={(v) => select(+v)}
              options={files.map((f, i) => ({
                value: String(i),
                label: f.name,
              }))}
            />
          </label>
        ) : (
          <strong>{file.name}</strong>
        )}

        {s.id === "docDiff" ? (
          <p>
            Compare the first file with the second. Removed text appears in [−
            −] and additions in [+ +].
          </p>
        ) : s.id === "perspective" ? (
          <Corners file={file} s={s} update={update} />
        ) : s.id === "sheetViewer" || s.id === "subEdit" ? (
          <SourceEditor file={file} s={s} update={update} />
        ) : combined ? (
          <LivePreview files={files} s={s} />
        ) : playing ? (
          <Playback key={fileKey} file={file} s={s} update={update} />
        ) : (
          <Surface
            key={fileKey}
            index={index}
            file={file}
            s={s}
            update={update}
          />
        )}
        {!combined &&
          (ordered ||
            playing ||
            crops.includes(s.id) ||
            [
              "split",
              "organise",
              "sheetViewer",
              "sample",
              "perspective",
              "fill",
              "videoThumb",
              "vMark",
              "subEdit",
            ].includes(s.id) ||
            kind === "gif") && (
            <LivePreview s={s} files={files} selected={index} onlyAfter />
          )}
      </div>
      <div>
        {ordered && (
          <>
            <strong>File order</strong>
            {order ? (
              <ol className="input-sequence">
                {order.map((i, at) => (
                  <li key={i}>
                    <button
                      aria-pressed={index === i}
                      onClick={() => select(i)}
                    >
                      {at + 1}. {files[i].name}
                    </button>
                    <button
                      aria-label={"Move " + files[i].name + " earlier"}
                      disabled={!at}
                      onClick={() => move(at, -1)}
                    >
                      <ArrowLeft size={17} />
                    </button>
                    <button
                      aria-label={"Move " + files[i].name + " later"}
                      disabled={at === order.length - 1}
                      onClick={() => move(at, 1)}
                    >
                      <ArrowRight size={17} />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p data-field-error role="status">
                The previous order doesn’t fit this batch.
              </p>
            )}
            <button onClick={() => update({ inputOrder: "Original" })}>
              Reset order
            </button>
          </>
        )}
        {s.id === "fill" && <FormEditor file={file} s={s} update={update} />}
        {s.id === "gEdit" && <FrameEditor file={file} s={s} update={update} />}
        <StepFields s={s} update={update} visual />

        <p>{spec(s.id).hint}</p>
      </div>
    </div>
  );
}

function FormEditor({ file, s, update }: { file: File } & Edit) {
  const [fields, set] = useState<
    Awaited<ReturnType<typeof import("./pages").formFields>>
  >([]);
  const [error, fail] = useState("");
  useEffect(() => {
    let stale = false;
    import("./pages")
      .then((m) => m.formFields(file))
      .then((list) => {
        if (!stale) {
          set(list);
          fail(list.length ? "" : "This PDF has no supported form fields.");
        }
      })
      .catch(() => {
        if (!stale) fail("Could not load this form.");
      });
    return () => {
      stale = true;
    };
  }, [file]);
  let values: Params = {};
  try {
    values = JSON.parse(s.p.values) ?? {};
  } catch {
    return <p role="alert">Check the field values.</p>;
  }
  return (
    <div className="fields">
      {error && <p>{error}</p>}
      {fields.map((field) => {
        const edit = (value: string) =>
          update({
            values: JSON.stringify({ ...values, [field.name]: value }),
          });
        const value = Object.hasOwn(values, field.name)
          ? String(values[field.name])
          : field.value;
        return (
          <div className="tool-field" key={field.name}>
            <label>
              {field.name}
              {field.options.length ? (
                <Picker
                  label={field.name}
                  value={value}
                  options={field.options.map((v) => ({
                    value: v,
                    label:
                      v === "true"
                        ? "Checked"
                        : v === "false"
                          ? "Unchecked"
                          : v,
                  }))}
                  onSelect={edit}
                />
              ) : (
                <TextInput
                  value={value}
                  onChange={(e) => edit(e.target.value)}
                />
              )}
            </label>
          </div>
        );
      })}
    </div>
  );
}
function FrameEditor({ file, s, update }: { file: File } & Edit) {
  const [frames, set] = useState<string[]>([]);
  useEffect(() => {
    let gone = false;
    import("./animation")
      .then((m) => m.decodeGif(file))
      .then(({ frames }) => {
        if (gone) return;
        const c = document.createElement("canvas");
        c.width = 84;
        c.height = 60;
        set(
          frames.map(({ image }) => {
            const g = c.getContext("2d")!;
            g.clearRect(0, 0, 84, 60);
            g.drawImage(image, 0, 0, 84, 60);
            return c.toDataURL();
          }),
        );
      })
      .catch(() => {
        if (!gone) set([]);
      });
    return () => {
      gone = true;
    };
  }, [file]);
  const order =
    s.p.order === "all"
      ? frames.map((_, i) => i + 1)
      : s.p.order.split(",").map(Number);
  return (
    <div className="animation-editor">
      <strong>Frames</strong>
      <p>
        Tap to include or exclude a frame. Drag to reorder, or use the numbers
        below.
      </p>
      <p>
        Export order · {order.filter(Boolean).join(" → ") || "Select a frame"}
      </p>
      <div className="frame-strip">
        {frames.map((url, i) => (
          <button
            type="button"
            key={i}
            draggable
            aria-pressed={order.includes(i + 1)}
            onDragStart={(e) =>
              e.dataTransfer.setData("text/plain", String(i + 1))
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = Number(e.dataTransfer.getData("text/plain"));
              if (!order.includes(from) || from === i + 1) return;
              const next = order.filter((n) => n !== from);
              next.splice(order.indexOf(i + 1), 0, from);
              update({ order: next.join(",") });
            }}
            onClick={() =>
              update({
                order: (order.includes(i + 1)
                  ? order.filter((n) => n !== i + 1)
                  : [...order.filter(Boolean), i + 1]
                ).join(","),
              })
            }
          >
            <img draggable={false} src={url} alt="" />
            {i + 1}
            {order.includes(i + 1) ? " ✓" : ""}
          </button>
        ))}
      </div>
      <button onClick={() => update({ order: "all" })}>
        Restore all frames
      </button>
    </div>
  );
}

function Corners({ file, s, update }: Edit & { file: File }) {
  const url = useURL(file);
  const v = s.p.corners.split(",").map(Number);
  const valid = v.length === 8 && v.every((x) => x >= 0 && x <= 100);
  function move(i: number, x: number, y: number) {
    const next = v.slice();
    next.splice(
      i * 2,
      2,
      clamp(Math.round(x), 0, 100),
      clamp(Math.round(y), 0, 100),
    );
    update({ corners: next.join(",") });
  }
  return (
    <div className="preview-pad">
      <div className="corner-editor">
        {url && <img src={url} alt="Document corners" draggable={false} />}
        {valid && (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points={s.p.corners}
                fill="var(--accent)"
                fillOpacity=".17"
                stroke="var(--control-focus)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {["Top left", "Top right", "Bottom right", "Bottom left"].map(
              (name, i) => (
                <button
                  key={i}
                  aria-label={name + " corner"}
                  style={{ left: v[i * 2] + "%", top: v[i * 2 + 1] + "%" }}
                  onPointerDown={(e) =>
                    e.currentTarget.setPointerCapture(e.pointerId)
                  }
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const b =
                      e.currentTarget.parentElement!.getBoundingClientRect();
                    move(
                      i,
                      (100 * (e.clientX - b.x)) / b.width,
                      (100 * (e.clientY - b.y)) / b.height,
                    );
                  }}
                  onKeyDown={(e) => {
                    if (!e.key.startsWith("Arrow")) return;
                    e.preventDefault();
                    move(
                      i,
                      v[i * 2] +
                        (e.key === "ArrowLeft"
                          ? -1
                          : e.key === "ArrowRight"
                            ? 1
                            : 0),
                      v[i * 2 + 1] +
                        (e.key === "ArrowUp"
                          ? -1
                          : e.key === "ArrowDown"
                            ? 1
                            : 0),
                    );
                  }}
                />
              ),
            )}
          </>
        )}
      </div>
    </div>
  );
}
function SourceEditor({ file, s, update }: Edit & { file: File }) {
  const [rows, setRows] = useState<string[][]>([]),
    [data, setData] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    let old = false;
    async function load() {
      if (s.id === "subEdit") {
        const text = await file.text();
        if (!old) setData(text);
      } else {
        const { sheetRows } = await import("./suite-documents");
        const rows = await sheetRows(file, s.p.sheet);
        if (!old) setRows(rows);
      }
      if (!old) fail("");
    }
    load().catch((e) => {
      if (!old) fail(e.message);
    });
    return () => {
      old = true;
    };
  }, [file, s.id, s.p.sheet]);
  if (error) return <p role="status">{error}</p>;
  if (s.id === "subEdit")
    return (
      <label>
        Subtitle text and timing
        <textarea
          className="control-text suite-text"
          rows={14}
          value={s.p.cues === "\n" ? "" : s.p.cues || data}
          // Empty means untouched in saved steps. A blank cue still needs validation.
          onChange={(e) => update({ cues: e.target.value || "\n" })}
        />
      </label>
    );
  return (
    <>
      <p>{rows.length} rows · Previewing up to 200 rows and 40 columns</p>
      <div className="suite-table" tabIndex={0}>
        <table>
          {
            <tbody>
              {rows.slice(0, 200).map((row, i) => (
                <tr key={i}>
                  <th>{i + 1}</th>
                  {row.slice(0, 40).map((value, j) => (
                    <td key={j}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          }
        </table>
      </div>
    </>
  );
}
