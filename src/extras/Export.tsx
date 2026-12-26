import { createContext, useCallback, useEffect, useState } from "react";
import { Copy, Undo2, Redo2 } from "lucide-react";
import { TextInput } from "../Controls";
import { encode, read } from "../image";
import { run } from "../engine";
import type { Step } from "../tools";

import { bytes } from "./process";
export const PreviewContext = createContext<
  ((out: File[], count?: number) => void) | undefined
>(undefined);
export function rename(file: File, name: string) {
  const suffix = file.name.match(/\.[a-z0-9]{1,12}$/i)?.[0] ?? "";
  let stem = name
    .trim()
    .replace(/[\x00-\x1f<>:"/\\|?*]/g, "-")
    .replace(/^\.+|[ .]+$/g, "")
    .slice(0, 155);
  if (suffix && stem.toLowerCase().endsWith(suffix.toLowerCase()))
    stem = stem.slice(0, -suffix.length);
  return stem ? new File([file], stem + suffix, { type: file.type }) : file;
}
export function CopyResult({ file }: { file: File }) {
  const [label, set] = useState("Copy result");
  useEffect(() => set("Copy result"), [file]);
  const image = /^image\/(png|jpeg|webp|bmp)$/.test(file.type);
  if (!image && !/^(text\/|application\/(json|xml|x-ndjson))/.test(file.type))
    return null;
  async function copy() {
    try {
      if (image) {
        const blob =
          file.type === "image/png"
            ? file
            : read(file).then((ctx) => encode(ctx));
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
      } else await navigator.clipboard.writeText(await file.text());
      set("Copied");
    } catch {
      set("Copy unavailable · Download instead");
    }
  }
  return (
    <button type="button" onClick={copy} aria-live="polite">
      <Copy size={15} />
      {label}
    </button>
  );
}
export function ResultActions({
  file,
  onName,
}: {
  file: File;
  onName: (name: string) => void;
}) {
  const [value, set] = useState(file.name.replace(/\.[a-z0-9]+$/i, ""));
  return (
    <div className="result-actions">
      <TextInput
        aria-label="Output filename"
        value={value}
        onChange={(e) => {
          set(e.target.value);
          onName(e.target.value);
        }}
      />
      <CopyResult file={file} />
    </div>
  );
}
export function HistoryActions({
  undo,
  redo,
}: {
  undo?: () => void;
  redo?: () => void;
}) {
  return (
    <>
      {[undo, redo].map((fn, i) => (
        <button
          type="button"
          key={i}
          className="undo-action"
          title={i ? "Redo" : "Undo"}
          aria-label={i ? "Redo" : "Undo"}
          disabled={!fn}
          onClick={fn}
        >
          {i ? <Redo2 size={17} /> : <Undo2 size={17} />}
        </button>
      ))}
    </>
  );
}
export function ExportOptions({
  name,
  setName,
  files,
  steps,
  preview,
}: {
  name: string;
  setName: (name: string) => void;
  files: File[];
  steps: Step[];
  preview?: File[];
}) {
  const [manual, set] = useState<{
    steps: Step[];
    files: File[];
    out?: File[];
    message?: string;
  }>();
  const current =
    manual?.steps === steps && manual.files === files ? manual : undefined;
  const out = current?.out || preview;
  const total = out?.reduce((n, f) => n + f.size, 0) ?? 0,
    original = files.reduce((n, f) => n + f.size, 0);
  const delta = original ? Math.round((total / original - 1) * 100) : 0;
  async function estimate() {
    set({ steps, files, message: "Checking…" });
    try {
      set({ steps, files, out: await run(files, steps, () => {}) });
    } catch (e) {
      set({ steps, files, message: (e as Error).message });
    }
  }
  return (
    <div className="export-options">
      <TextInput
        aria-label="Output filename"
        placeholder={out?.length === 1 ? out[0].name : "Output filename"}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {out ? (
        <small>
          {out.length > 1 ? "Before ZIP · " : ""}
          {bytes(total)}
          {original > 0 && delta !== 0
            ? " · " +
              Math.abs(delta) +
              "% " +
              (delta < 0 ? "smaller" : "larger")
            : ""}
        </small>
      ) : current?.message ? (
        <small role="status">{current.message}</small>
      ) : (
        <button type="button" onClick={estimate}>
          Check size
        </button>
      )}
      {out?.length === 1 && <CopyResult file={out[0]} />}
    </div>
  );
}
export function usePreview(files: File[], steps: Step[], enabled: boolean) {
  const [cached, save] = useState<{
    files: File[];
    steps: Step[];
    out: File[];
  }>();
  const receive = useCallback(
    (out: File[], count = files.length) => {
      // A preview of a single item cannot estimate the entire batch.
      if (count === files.length) save({ files, steps, out });
    },
    [files, steps],
  );
  return {
    receive: enabled ? receive : undefined,
    preview:
      cached?.files === files && cached.steps === steps
        ? cached.out
        : undefined,
  };
}
