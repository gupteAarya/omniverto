import { PreviewContext } from "../extras/Export";
import { useContext } from "react";
import { devices, isDevice } from "./model";
import {
  Grid2X2,
  RectangleHorizontal,
  ListOrdered,
  ZoomIn,
  Pencil,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import {
  ArrowUpRight,
  CaseSensitive,
  Crop,
  ImagePlus,
  Monitor,
  MoveDiagonal2,
  RotateCcw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { Picker, Slider, TextInput, Toggle } from "../Controls";
import type { Params } from "../tools";
import { canvas, encode } from "../image";
import {
  clamp,
  codeExample,
  colors,
  template,
  isPost,
  faces,
  formats,
  layers,
  papers,
  postExample,
  type Layer,
} from "./model";
import { TemplateStrip } from "./TemplateStrip";
import { cropBox, outputSize, paint, source, type Source } from "./render";
import "./screenshot.css";

type Props = {
  toolId: string;
  files: File[];
  p: Params;
  update: (patch: Params) => void;
  upload?: () => void;
  capture?: (file: File) => void;
  cropEditor: (crop: Params, update: (patch: Params) => void) => ReactNode;
};
async function captureScreen() {
  const media = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: false,
  });
  const video = document.createElement("video");
  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = media;
    await video.play();
    if (video.requestVideoFrameCallback) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 500);
        video.requestVideoFrameCallback(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    const c = canvas(video.videoWidth, video.videoHeight);
    c.drawImage(video, 0, 0);
    return new File([await encode(c)], "Screen capture.png", {
      type: "image/png",
    });
  } finally {
    media.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
}
const resetView = { panX: "50", panY: "50", zoom: "100" };
const choices = (items: readonly string[]) =>
  items.map((value) => ({ label: value, value }));
const kinds = [
  "Caption",
  "Arrow",
  "Box",
  "Redact",
  "Mosaic",
  "Number",
  "Magnify",
  "Pen",
] as const;
const pointLayer = (l: Layer) =>
  ["Caption", "Number", "Magnify", "Pen"].includes(l.type);
const pct = (n: number) => n + "%";
const round = (n: number) => String(Math.round(n * 100) / 100);
function Range({
  name,
  value,
  min,
  max,
  set,
  unit = "",
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  set: (v: number) => void;
  unit?: string;
}) {
  return (
    <label className="shot-range">
      {name}
      <Slider
        aria-label={name}
        min={min}
        max={max}
        step={min < 1 ? 0.1 : 1}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
      <output>
        {+value.toFixed(1)}
        {unit}
      </output>
    </label>
  );
}
export function ScreenshotEditor({
  toolId,
  files,
  p,
  update,
  upload,
  capture,
  cropEditor,
}: Props) {
  const file = files[0];
  const [loaded, load] = useState<{ file?: File; input: Source }>();
  const [error, warn] = useState("");
  const [screenError, screenWarn] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [drawing, draw] = useState(false);
  const [selection, select] = useState(-1);
  const [crop, setCrop] = useState<Params>();
  const [geometry, measure] = useState<ReturnType<typeof paint>>();
  const target = useRef<HTMLCanvasElement>(null);
  // Draw text on a detached surface, just as the export engine does. Inherited
  // CSS and font settings on the visible canvas can change text metrics.
  const [surface] = useState(() => document.createElement("canvas"));
  const drag = useRef<
    | {
        x: number;
        y: number;
        index: number;
        handle: string;
        items: Layer[];
        origin: Params;
      }
    | undefined
  >(undefined);
  const [draft, preview] = useState<Params>();
  const live = draft ? { ...p, ...draft } : p;
  const input = loaded?.file === file ? loaded?.input : undefined;
  const items = layers(live),
    selected = items[selection];
  const example = p.mode === "Code" ? codeExample : postExample;
  const image = input?.image;
  const layout = template(p, !!image);
  const social = isPost(layout);
  const raw = layout === "Raw";
  const deviceMode = isDevice(layout);
  const showSample = !file && !p.data && p.mode !== "Blank" && !raw && !social;
  const [autoW, autoH] = (() => {
    try {
      return outputSize({ ...p, preset: "Automatic" }, input);
    } catch {
      return [0, 0];
    }
  })();
  const [w, h] = (() => {
    try {
      return outputSize(p, input);
    } catch {
      return [1600, 1000];
    }
  })();
  useEffect(() => {
    let stale = false;
    warn("");
    setCrop(undefined);
    load(undefined);
    Promise.all([source(file), document.fonts.ready]).then(
      ([input]) => {
        if (!stale) load({ file, input });
      },
      (e) => {
        if (!stale) warn(e.message);
      },
    );
    return () => {
      stale = true;
    };
  }, [file]);
  useLayoutEffect(() => {
    const el = target.current;
    if (!input || !el || crop) return;
    try {
      measure(paint(surface, live, input));
      if (el.width !== surface.width) el.width = surface.width;
      if (el.height !== surface.height) el.height = surface.height;
      const c = el.getContext("2d", { willReadFrequently: true })!;
      c.globalCompositeOperation = "copy";
      c.drawImage(surface, 0, 0);
      warn("");
    } catch (e) {
      measure(undefined);
      warn((e as Error).message);
    }
  }, [input, p, draft, crop]);
  const publish = useContext(PreviewContext);
  const hasMask = items.some((l) => l.type === "Mosaic" || l.type === "Redact");
  useEffect(() => {
    if (
      !publish ||
      error ||
      !geometry ||
      !input ||
      crop ||
      draft ||
      showSample ||
      (raw && !image) ||
      (toolId === "mosaic" && !hasMask)
    )
      return;
    let current = true;
    const timer = setTimeout(
      () =>
        surface.toBlob((blob) => {
          if (current && blob)
            publish([
              new File([blob], "screenshot.png", { type: "image/png" }),
            ]);
        }),
      300,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [
    publish,
    geometry,
    input,
    crop,
    draft,
    error,
    showSample,
    raw,
    image,
    toolId,
    hasMask,
    surface,
  ]);
  function replace(next: Layer[]) {
    update({ values: JSON.stringify(next) });
  }
  function edit(patch: Partial<Layer>) {
    replace(items.map((l, i) => (i === selection ? { ...l, ...patch } : l)));
  }
  function add(type: Layer["type"]) {
    draw(type === "Pen" && !drawing);
    if (type === "Pen") return;
    const caption = type === "Caption";
    select(items.length);
    replace([
      ...items,
      {
        type,
        text: caption
          ? "Your caption"
          : type === "Number"
            ? String(items.filter((l) => l.type === "Number").length + 1)
            : "",
        face: "Bold",
        size: caption
          ? 6
          : type === "Magnify"
            ? 12
            : type === "Number"
              ? 4
              : type === "Mosaic"
                ? 2
                : 0.95,
        ink: caption || type === "Redact" ? "#161722" : "#ff455e",
        highlight: caption,
        x: caption ? 50 : 22,
        y: caption ? 15 + (items.length % 6) * 12 : type === "Arrow" ? 72 : 28,
        x2: 55,
        y2: type === "Arrow" ? 46 : 64,
      },
    ]);
  }
  function pointer(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    if (e.type === "pointerdown") {
      if (drawing && items.length < 16) {
        const layer: Layer = {
          type: "Pen",
          ink: "#ff455e",
          size: 0.8,
          x: (100 * (e.clientX - box.left)) / box.width,
          y: (100 * (e.clientY - box.top)) / box.height,
          x2: 0,
          y2: 0,
          points: [[0, 0]],
          face: "Bold",
          text: "",
          highlight: false,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          index: items.length,
          items: [...items, layer],
          origin: p,
          handle: "pen",
        };
        select(items.length);
        return;
      }
      const node = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-item]",
      );
      const index = Number(node?.dataset.item ?? -1);
      select(index);
      if (index < 0 && !image) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        index,
        x: e.clientX,
        y: e.clientY,
        handle: node?.dataset.handle || "",
        items,
        origin: p,
      };
      return;
    }
    const d = drag.current;
    if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = ((e.clientX - d.x) / box.width) * 100,
      dy = ((e.clientY - d.y) / box.height) * 100;
    if (d.index === -1) {
      if (geometry)
        preview({
          panX: geometry.travelX
            ? round(clamp(+d.origin.panX - (dx * w) / geometry.travelX))
            : d.origin.panX,
          panY: geometry.travelY
            ? round(clamp(+d.origin.panY - (dy * h) / geometry.travelY))
            : d.origin.panY,
        });
      return;
    }
    const l = d.items[d.index],
      next = { ...l };
    if (d.handle === "pen") {
      if (l.points!.length < 600)
        l.points!.push([+dx.toFixed(2), +dy.toFixed(2)]);
    } else if (d.handle === "size") {
      const centerX = box.left + (box.width * l.x) / 100,
        centerY = box.top + (box.height * l.y) / 100;
      next.size = clamp(
        (l.size * Math.hypot(e.clientX - centerX, e.clientY - centerY)) /
          Math.max(1, Math.hypot(d.x - centerX, d.y - centerY)),
        1,
        25,
      );
    } else if (d.handle === "end") {
      next.x2 = clamp(l.x2 + dx);
      next.y2 = clamp(l.y2 + dy);
    } else if (d.handle === "start" || pointLayer(l)) {
      next.x = clamp(l.x + dx);
      next.y = clamp(l.y + dy);
    } else {
      const mx = clamp(dx, -Math.min(l.x, l.x2), 100 - Math.max(l.x, l.x2));
      const my = clamp(dy, -Math.min(l.y, l.y2), 100 - Math.max(l.y, l.y2));
      next.x += mx;
      next.x2 += mx;
      next.y += my;
      next.y2 += my;
    }
    preview({
      values: JSON.stringify(
        d.items.map((item, i) => (i === d.index ? next : item)),
      ),
    });
  }
  function range(
    key: string,
    name: string,
    min: number,
    max: number,
    unit = "%",
  ) {
    return (
      <Range
        name={name}
        value={+live[key]}
        min={min}
        max={max}
        unit={unit}
        set={(v) => update({ [key]: String(v) })}
      />
    );
  }
  function segment(key: string, values: string[]) {
    return (
      <div className="shot-switch">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            aria-label={v === "Code" ? "Code snippet mode" : undefined}
            aria-pressed={p[key] === v}
            onClick={() =>
              update(
                key === "mode"
                  ? { mode: v, layout: v === "Code" ? "Code" : "Frame" }
                  : { [key]: v },
              )
            }
          >
            {v}
          </button>
        ))}
      </div>
    );
  }
  function openCrop() {
    if (!image) return;
    const { x, y, w, h } = cropBox(p, image);
    setCrop({
      x: String(x),
      y: String(y),
      width: String(w),
      height: String(h),
    });
  }
  if (files.length > 1)
    return (
      <p role="alert">
        Choose one image or code file. Remove extra files above.
      </p>
    );
  if (crop && image)
    return (
      <div className="shot-trim">
        <div className="shot-toolbar">
          <button type="button" onClick={() => setCrop(undefined)}>
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              update({
                crop: [crop.x, crop.y, crop.width, crop.height].join(","),
                ...resetView,
              });
              setCrop(undefined);
            }}
          >
            Apply crop
          </button>
        </div>
        {cropEditor(crop, (patch) => setCrop({ ...crop, ...patch }))}
      </div>
    );
  const framePicker = image && toolId !== "mosaic" && (
    <div
      className="shot-toolbar shot-devices"
      role="group"
      aria-label="Device mockups"
    >
      {devices.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={layout === name}
          onClick={() => {
            select(-1);
            update({
              layout: name,
              preset: "Automatic",
              fit: "Fill",
              ...resetView,
            });
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="shot-editor">
      <div className="shot-left">
        {toolId === "screenshot" && (
          <TemplateStrip
            value={layout}
            choose={(name) => {
              select(-1);
              update({
                layout: name,
                preset: "Automatic",
                mode:
                  name === "Code" ? "Code" : name === "Frame" ? "Post" : p.mode,
                theme: isPost(name) ? "Light" : "Dark",
                ...resetView,
              });
            }}
          />
        )}
        {toolId === "mockup" && framePicker}
        <div className="shot-toolbar">
          {upload && !file && (
            <button type="button" onClick={upload}>
              <ImagePlus />
              Add image
            </button>
          )}
          {capture &&
            !file &&
            navigator.mediaDevices?.getDisplayMedia !== undefined && (
              <button
                type="button"
                disabled={capturing}
                onClick={async () => {
                  setCapturing(true);
                  screenWarn("");
                  try {
                    capture(await captureScreen());
                  } catch (e) {
                    if ((e as Error).name !== "NotAllowedError")
                      screenWarn(
                        "Couldn’t capture this screen. Paste or upload a screenshot instead.",
                      );
                  } finally {
                    setCapturing(false);
                  }
                }}
              >
                <Monitor />
                Capture
              </button>
            )}
          {image && !error && (
            <button type="button" onClick={openCrop}>
              <Crop />
              Crop image
            </button>
          )}
          {kinds.map((kind, i) => {
            if (toolId === "mosaic" && !["Mosaic", "Redact"].includes(kind))
              return null;
            const Icon = [
              CaseSensitive,
              ArrowUpRight,
              Square,
              RectangleHorizontal,
              Grid2X2,
              ListOrdered,
              ZoomIn,
              Pencil,
            ][i];
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={kind === "Pen" ? drawing : undefined}
                disabled={items.length >= 16}
                onClick={() => add(kind)}
              >
                <Icon />
                {kind}
              </button>
            );
          })}
        </div>
        {drawing && <small>Draw on the image with your mouse or finger.</small>}
        {toolId === "mosaic" && !hasMask && (
          <small>
            Choose Mosaic or Redact, then drag the box and its corners to cover
            an area.
          </small>
        )}
        <div className="shot-stage">
          <div
            className="shot-art"
            style={{
              aspectRatio: w + "/" + h,
              maxWidth: "calc(var(--art-height, 100dvh) * " + w / h + ")",
              width: "min(100%, " + ((h > w ? 43 : 44) * w) / h + "dvh)",
            }}
            onPointerDown={pointer}
            onPointerMove={pointer}
            onPointerUp={() => {
              if (draft?.values && draft.values.length > 32000)
                screenWarn(
                  "Too many pen strokes. Shorten the stroke or remove an annotation.",
                );
              else if (draft) {
                screenWarn("");
                update(draft);
              }
              draw(false);
              preview(undefined);
              drag.current = undefined;
            }}
            onPointerCancel={() => {
              drag.current = undefined;
              preview(undefined);
            }}
          >
            <canvas
              ref={target}
              aria-label="Screenshot preview"
              style={{ visibility: geometry && !error ? "visible" : "hidden" }}
            />
            {geometry?.boxes.map((b, i) => {
              const l = items[i];
              if (!l) return null;
              const caption = pointLayer(l);
              const handle = (kind: string, x: number, y: number) => (
                <span
                  className="shot-handle"
                  data-handle={kind}
                  data-item={i}
                  style={{ left: pct(x), top: pct(y) }}
                >
                  {kind === "size" && <MoveDiagonal2 size={13} />}
                </span>
              );
              return (
                <div key={i}>
                  <div
                    data-item={i}
                    className="shot-bound"
                    data-current={i === selection}
                    style={{
                      left: pct((100 * b.x) / w),
                      top: pct((100 * b.y) / h),
                      width: pct((100 * b.w) / w),
                      height: pct((100 * b.h) / h),
                    }}
                  />
                  {i === selection &&
                    l.type !== "Pen" &&
                    (caption ? (
                      handle(
                        "size",
                        (100 * (b.x + b.w)) / w,
                        (100 * (b.y + b.h)) / h,
                      )
                    ) : (
                      <>
                        {handle("start", l.x, l.y)}
                        {handle("end", l.x2, l.y2)}
                      </>
                    ))}
                </div>
              );
            })}
          </div>
          {error && <div role="alert">{error}</div>}
          {raw && !image && !error && (
            <div role="alert">
              Add or paste an image to keep its original size.
            </div>
          )}
          {showSample && (
            <button
              type="button"
              className="shot-sample"
              onClick={() => update({ data: example })}
            >
              Use this example
            </button>
          )}
        </div>
        <div className="shot-meta">
          <span>
            {w} × {h} px · PNG
          </span>
          <span>
            {selected
              ? selected.type === "Caption"
                ? "Drag to move · Pull the corner to resize"
                : "Drag either end to adjust"
              : image
                ? "Fill or zoom, then drag to frame"
                : "Drop or paste an image"}
          </span>
        </div>
        {hasMask && (
          <small>
            Only solid redaction hides details completely. Recheck each area
            after cropping, zooming or changing templates.
          </small>
        )}
        {screenError && <p role="alert">{screenError}</p>}
        {!!items.length && (
          <div className="shot-layers">
            {items.map((l, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={selection === i}
                onClick={() => select(i)}
              >
                {i + 1}. {l.type === "Caption" ? l.text || l.type : l.type}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="shot-panel tool-field">
        {toolId === "screenshot" && framePicker}
        {selected ? (
          <section>
            <div className="shot-row">
              <strong>{selected.type}</strong>
              <button
                type="button"
                aria-label="Remove annotation"
                onClick={() => {
                  replace(items.filter((_, i) => i !== selection));
                  select(-1);
                }}
              >
                <Trash2 />
              </button>
              <button
                type="button"
                aria-label="Finish annotation"
                onClick={() => select(-1)}
              >
                <X />
              </button>
            </div>
            {selected.type === "Caption" && (
              <>
                <textarea
                  aria-label="Caption text"
                  className="control-text"
                  rows={2}
                  maxLength={360}
                  value={selected.text}
                  onChange={(e) => edit({ text: e.target.value })}
                />
                <Picker
                  label="Caption font"
                  value={selected.face}
                  options={choices(faces)}
                  onSelect={(v) => edit({ face: v as Layer["face"] })}
                />
                <label className="shot-row">
                  <strong className="shot-marker">Highlight</strong>
                  <Toggle
                    aria-label="Highlight"
                    checked={selected.highlight}
                    onChange={(e) =>
                      edit({
                        highlight: e.target.checked,
                        ...(e.target.checked ? { ink: colors[0] } : {}),
                      })
                    }
                  />
                </label>
              </>
            )}
            {selected.type === "Number" && (
              <label>
                Number
                <TextInput
                  type="number"
                  min={1}
                  max={99}
                  value={selected.text}
                  onChange={(e) => edit({ text: e.target.value.slice(0, 2) })}
                />
              </label>
            )}
            {["Arrow", "Box"].includes(selected.type) && (
              <label>
                Dashed{" "}
                <Toggle
                  checked={!!selected.dashed}
                  onChange={(e) => edit({ dashed: e.target.checked })}
                />
              </label>
            )}
            {selected.type !== "Mosaic" && (
              <div className="shot-palette">
                {colors.map((color) => (
                  <button
                    type="button"
                    key={color}
                    aria-label={"Ink " + color}
                    aria-pressed={selected.ink === color}
                    style={{ background: color }}
                    onClick={() => edit({ ink: color })}
                  />
                ))}
              </div>
            )}
            {selected.type === "Redact" ? null : selected.type === "Caption" ? (
              <Range
                name="Font size"
                min={1}
                max={25}
                value={selected.size}
                set={(size) => edit({ size })}
              />
            ) : (
              <Range
                name={
                  selected.type === "Mosaic"
                    ? "Block size"
                    : pointLayer(selected)
                      ? "Size"
                      : "Stroke"
                }
                min={0.2}
                max={
                  pointLayer(selected)
                    ? 25
                    : selected.type === "Mosaic"
                      ? 12
                      : 4
                }
                value={selected.size}
                set={(size) => edit({ size })}
              />
            )}
            {(
              ["x", "y", ...(pointLayer(selected) ? [] : ["x2", "y2"])] as const
            ).map((key, i) => (
              <Range
                key={key}
                name={["Across", "Down", "End X", "End Y"][i]}
                min={0}
                max={100}
                value={Number(selected[key as keyof Layer])}
                set={(n) => edit({ [key]: n })}
              />
            ))}
            <button className="pill" type="button" onClick={() => select(-1)}>
              Done
            </button>
          </section>
        ) : (
          <>
            {social && (
              <section>
                <strong>
                  {layout} {layout === "YouTube" ? "video" : "post"}
                </strong>
                <label className="shot-detail">
                  {layout === "YouTube" ? "Channel name" : "Display name"}
                  <TextInput
                    maxLength={40}
                    value={p.author}
                    onChange={(e) => update({ author: e.target.value })}
                  />
                </label>
                {(layout === "X" || layout === "Instagram") && (
                  <label className="shot-detail">
                    Username
                    <TextInput
                      maxLength={30}
                      value={p.handle}
                      onChange={(e) => update({ handle: e.target.value })}
                    />
                  </label>
                )}
                {!input?.code && (
                  <label className="shot-detail">
                    {layout === "YouTube" ? "Video title" : "Post caption"}
                    <textarea
                      className="control-text"
                      rows={2}
                      value={p.message}
                      placeholder={image ? "Write a caption…" : postExample}
                      maxLength={500}
                      onChange={(e) => update({ message: e.target.value })}
                    />
                  </label>
                )}
                <div className="shot-row">
                  <label className="shot-detail">
                    Time
                    <TextInput
                      maxLength={22}
                      value={p.stamp}
                      onChange={(e) => update({ stamp: e.target.value })}
                    />
                  </label>
                  <label className="shot-detail">
                    {layout === "YouTube" ? "Views" : "Activity"}
                    <TextInput
                      maxLength={45}
                      value={p.metrics}
                      placeholder={
                        layout === "YouTube" ? "12K views" : "256 likes"
                      }
                      onChange={(e) => update({ metrics: e.target.value })}
                    />
                  </label>
                </div>
                {segment("theme", ["Light", "Dark"])}
              </section>
            )}
            {layout === "Code" && (
              <section>
                <label className="shot-detail">
                  Window title
                  <TextInput
                    maxLength={42}
                    value={p.filename}
                    placeholder="index.ts"
                    onChange={(e) => update({ filename: e.target.value })}
                  />
                </label>
                {image && segment("theme", ["Dark", "Light"])}
              </section>
            )}
            <section>
              <strong>Canvas</strong>
              <Picker
                label="Canvas size"
                value={p.preset}
                options={[
                  {
                    label:
                      (raw ? "Original" : "Automatic") +
                      " · " +
                      [autoW, autoH].join(" × "),
                    value: "Automatic",
                  },
                  ...Object.entries(formats).map(([label, [a, b]]) => ({
                    value: label,
                    label:
                      label === "Custom"
                        ? label
                        : label + " · " + a + " × " + b,
                  })),
                ]}
                onSelect={(preset) => update({ preset })}
              />
              {p.preset === "Custom" && (
                <div className="shot-row">
                  {["width", "height"].map((k) => (
                    <label key={k}>
                      {k}
                      <TextInput
                        aria-label={"Canvas " + k}
                        inputMode="numeric"
                        value={p[k]}
                        onChange={(e) => update({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              )}
              {!raw && (
                <div className="shot-palette">
                  {Object.entries(papers).map(([name, stops]) => (
                    <button
                      type="button"
                      title={name}
                      aria-label={name + " background"}
                      aria-pressed={p.paper === name}
                      key={name}
                      onClick={() => update({ paper: name })}
                      style={
                        name === "Transparent"
                          ? {}
                          : {
                              background:
                                stops.length === 1
                                  ? stops[0]
                                  : "linear-gradient(135deg," +
                                    stops.join(",") +
                                    ")",
                            }
                      }
                    />
                  ))}
                </div>
              )}
            </section>
            {image ? (
              <section>
                <div className="shot-row">
                  <strong>Image</strong>
                  <button
                    type="button"
                    onClick={() =>
                      update({ crop: "Full", fit: "Fit", ...resetView })
                    }
                  >
                    <RotateCcw />
                    Reset crop
                  </button>
                </div>
                {segment("fit", ["Fit", "Fill"])}
                {range("zoom", "Zoom", 100, 500)}
                {!!geometry?.travelX && range("panX", "Across", 0, 100)}
                {!!geometry?.travelY && range("panY", "Down", 0, 100)}
              </section>
            ) : (
              !social &&
              !raw && (
                <section>
                  {segment(
                    "mode",
                    file ? ["Code", "Post"] : ["Code", "Post", "Blank"],
                  )}
                  {p.mode !== "Blank" && (
                    <>
                      {!file && (
                        <textarea
                          className="control-text"
                          aria-label={
                            p.mode === "Code" ? "Code snippet" : "Post text"
                          }
                          placeholder={
                            p.mode === "Code"
                              ? "Paste code here…"
                              : "Write your post…"
                          }
                          value={p.data}
                          rows={5}
                          maxLength={8000}
                          onChange={(e) => update({ data: e.target.value })}
                        />
                      )}
                      {segment("theme", ["Dark", "Light"])}
                    </>
                  )}
                </section>
              )
            )}
            {!raw && (image || social || p.mode !== "Blank") && (
              <section>
                <div className="shot-row">
                  <strong>Frame</strong>
                  <label>
                    Shadow{" "}
                    <Toggle
                      checked={p.shadow === "On"}
                      onChange={(e) =>
                        update({ shadow: e.target.checked ? "On" : "Off" })
                      }
                    />
                  </label>
                </div>
                {range("padding", "Padding", 0, 35)}
                {!deviceMode && range("radius", "Corners", 0, 20)}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
