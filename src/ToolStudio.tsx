import { shotEditors } from "./extras/catalog";
import {
  PreviewContext,
  ExportOptions,
  HistoryActions,
  usePreview,
} from "./extras/Export";
import { generates } from "./suite-catalog";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  File,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { spec, step, type Step } from "./tools";
import { ToolPicker } from "./Controls";
import { PaperArt } from "./PaperArt";
import { InlineEditor } from "./visual-editor";
import { conflict } from "./workflow";

type Props = {
  undo?: () => void;
  redo?: () => void;
  name: string;
  setName: (name: string) => void;
  folder: (files: File[]) => void;
  steps: Step[];
  files: File[];
  busy: string;
  message: string;
  bookmark: ReactNode;
  close: () => void;
  addFiles: () => void;
  onCapture: (file: File) => void;
  removeFile: (at: number) => void;
  change: (steps: Step[], edited?: Step) => void;
  execute: () => void;
  download?: () => void;
  downloadLabel?: string;
  downloadDisabled?: boolean;
  receipt?: string;
  adjustment?: { label: string; apply: () => void };
};
export function ToolStudio({
  undo,
  redo,
  name,
  setName,
  folder,
  steps,
  files,
  busy,
  message,
  bookmark,
  close,
  addFiles,
  onCapture,
  removeFile,
  change,
  execute,
  download,
  downloadLabel,
  downloadDisabled,
  receipt,
  adjustment,
}: Props) {
  const { receive, preview } = usePreview(files, steps, !!download);
  const [selected, select] = useState(0);
  const index = Math.min(selected, steps.length - 1);
  const current = steps[index];
  const tool = spec(current.id);
  const multi = steps.length > 1;
  const needsFiles = !generates(steps[0].id);
  const mismatch = conflict(files, steps);
  const active = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    active.current?.parentElement?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
    heading.current?.focus({ preventScroll: true });
  }, [index, multi]);
  function move(i: number, offset: number) {
    const next = steps.slice();
    next.splice(i + offset, 0, ...next.splice(i, 1));
    select(next.indexOf(current));
    change(next);
  }
  function remove(i: number) {
    const next = steps.filter((_, at) => at !== i);
    select(i === index ? Math.min(i, next.length - 1) : next.indexOf(current));
    change(next);
  }
  const addStep = (
    <ToolPicker
      count={steps.length}
      onSelect={(id) => {
        select(steps.length);
        change([...steps, step(id)]);
      }}
    />
  );
  const run = (
    <button
      className="primary"
      disabled={!!mismatch || !!busy || !!downloadDisabled}
      onClick={download ?? execute}
    >
      {download ? (
        <Download size={18} aria-hidden="true" />
      ) : (
        <Check size={18} />
      )}
      {download ? downloadLabel : multi ? "Run all steps" : "Run tool"}
    </button>
  );
  return (
    <fieldset
      disabled={!!busy}
      className={"studio-body" + (multi ? " with-steps" : "")}
    >
      <div className="studio-main">
        <div className="studio-top">
          <span className="bookmark-art">
            <PaperArt tool={tool} />
          </span>
          <h1 ref={heading} tabIndex={-1}>
            {tool.label}
          </h1>
          <HistoryActions undo={undo} redo={redo} />
          {multi && bookmark}
          <button onClick={close} className="studio-close" aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {files.length > 0 && needsFiles && (
          <div className="source-row">
            <div>
              {files.length > 200 ? (
                <span>
                  {files.length.toLocaleString()} files{" "}
                  <button
                    aria-label="Remove all files"
                    onClick={() => folder([])}
                  >
                    <X size={15} />
                  </button>
                </span>
              ) : (
                files.map((file, i) => (
                  <span key={i}>
                    <File size={15} />
                    <span title={file.name}>{file.name}</span>
                    <button
                      aria-label={"Remove " + file.name}
                      onClick={() => removeFile(i)}
                    >
                      <X size={15} />
                    </button>
                  </span>
                ))
              )}
            </div>
            <button onClick={addFiles}>
              <Plus size={17} />
              Add files
            </button>
          </div>
        )}
        <div className="studio-scroll" key={index + tool.id}>
          {["folderTree", "fileSizes"].includes(current.id) && index === 0 && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.webkitdirectory = true;
                input.multiple = true;
                input.onchange = () => {
                  if (input.files?.length) folder(Array.from(input.files));
                };
                input.click();
              }}
            >
              Choose folder
            </button>
          )}
          {!files.length &&
            needsFiles &&
            !shotEditors.has(current.id) &&
            !steps[0].p.data?.trim() && (
              <button
                className="studio-drop"
                onClick={addFiles}
                aria-label="Add files"
              >
                <Upload size={24} />
                <strong>Add files</strong>
                <span>or drop them here</span>
              </button>
            )}
          <PreviewContext.Provider value={receive}>
            <InlineEditor
              upload={addFiles}
              capture={onCapture}
              files={files}
              steps={steps}
              index={index}
              update={(patch, source) => {
                const edited = { ...current, p: { ...current.p, ...patch } };
                change(
                  steps.map((s, i) => (i === index ? edited : s)),
                  source === "metadata" ? undefined : edited,
                );
              }}
            />
          </PreviewContext.Provider>
          {download && (
            <button
              type="button"
              className="studio-review"
              disabled={!!busy || !!mismatch || !!downloadDisabled}
              onClick={execute}
            >
              Review result
            </button>
          )}
        </div>
        {download && (
          <ExportOptions
            name={name}
            setName={setName}
            files={files}
            steps={steps}
            preview={preview}
          />
        )}
        {busy ? (
          <p role="status">{busy}</p>
        ) : message || mismatch ? (
          <div role="alert">
            {message || mismatch?.reason}
            {adjustment && (
              <button className="pill" onClick={adjustment.apply}>
                {adjustment.label}
              </button>
            )}
            {mismatch?.fix && (
              <button onClick={() => change(mismatch.fix!)}>
                {mismatch.label}
              </button>
            )}
          </div>
        ) : receipt ? (
          <p className="studio-download-receipt" role="status">
            <Check size={16} aria-hidden="true" /> {receipt}
          </p>
        ) : null}
        {!multi && (
          <div className="studio-actions">
            {bookmark}
            {addStep}
            {run}
          </div>
        )}
      </div>
      {multi && (
        <aside className="step-map" aria-label="Your steps">
          <h3>Your steps</h3>
          <ol>
            {steps.map(({ id }, i) => {
              const { Icon, label, color } = spec(id);
              return (
                <li className="step" key={i + id}>
                  <button
                    className="choose-step"
                    ref={index === i ? active : null}
                    aria-current={index === i ? "step" : undefined}
                    onClick={() => select(i)}
                  >
                    <span className={"badge " + color}>
                      <Icon size={18} />
                    </span>
                    <span>
                      {i + 1}. {label}
                    </span>
                  </button>
                  {index === i && (
                    <div className="edit-step">
                      <button
                        onClick={() => move(i, -1)}
                        aria-label="Move step up"
                        disabled={!i}
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        onClick={() => move(i, 1)}
                        aria-label="Move step down"
                        disabled={i === steps.length - 1}
                      >
                        <ArrowDown size={16} />
                      </button>
                      <button
                        onClick={() => remove(i)}
                        aria-label="Remove step"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="studio-actions">
            {addStep}
            {run}
          </div>
        </aside>
      )}
    </fieldset>
  );
}
