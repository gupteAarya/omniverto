import { useState, useEffect, useRef } from "react";
import {
  Undo2,
  Redo2,
  ChevronDown,
  Paperclip,
  Check,
  ArrowRight,
  Bookmark,
  FolderArchive,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { spec, step, type Step } from "./tools";
import { fileKind, outputKind, integrate, conflict } from "./workflow";
import { suiteCandidates } from "./quick-tools";

export type AssistantProps = {
  preferred: string[];
  files: File[];
  results: File[];
  steps: Step[];
  busy: string;
  source: string;
  chat: { request?: string; reply?: string }[];
  undo?: () => void;
  redo?: () => void;
  onAsk: (request: string) => void;
  onUpdate: (next: Step[], reply: string) => void;
  onSave?: () => void;
  onZip: () => void;
  blocked: boolean;
};
function bytes(n: number) {
  return n >= 1000000
    ? +(n / 1000000).toFixed(2) + " MB"
    : n >= 1000
      ? +(n / 1000).toFixed(1) + " KB"
      : n + " B";
}
function total(files: File[]) {
  return files.reduce((sum, f) => sum + f.size, 0);
}
function FileInfo({ file }: { file: File }) {
  const [dims, setDims] = useState("");
  useEffect(() => {
    setDims("");
    const kind = fileKind(file);
    if (!["image", "gif", "video"].includes(kind)) return;
    const url = URL.createObjectURL(file);
    const node =
      kind === "video" ? document.createElement("video") : new Image();
    if (node instanceof HTMLVideoElement) {
      node.preload = "metadata";
      node.onloadedmetadata = () =>
        setDims(node.videoWidth + " × " + node.videoHeight);
    } else
      node.onload = () =>
        setDims(node.naturalWidth + " × " + node.naturalHeight);
    node.src = url;
    return () => {
      node.onload = null;
      node.onloadedmetadata = null;
      node.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    <div className="file-info">
      <strong>{file.name}</strong>
      <span>
        {file.name.split(".").pop()?.toUpperCase()} · {bytes(file.size)}
        {dims ? " · " + dims : ""}
      </span>
    </div>
  );
}
function Inputs({ files }: { files: File[] }) {
  const [expanded, setExpanded] = useState(files.length === 1);
  if (!files.length) return null;
  return (
    <div className="assistant-files">
      <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
        <Paperclip size={15} />
        {files.length} {files.length === 1 ? "file" : "files"} ·{" "}
        {bytes(total(files))}
        <ChevronDown size={15} />
      </button>
      {expanded &&
        files.map((file, index) => <FileInfo file={file} key={index} />)}
    </div>
  );
}
function Options({
  preferred,
  steps,
  files,
  onAsk,
  onUpdate,
  results,
  onSave,
  onZip,
}: AssistantProps) {
  const first = steps[0];
  const matching =
    first?.id === "compress" && first.p.skip !== "Keep originals"
      ? files.filter(
          (f) =>
            f.size <= Number(first.p.maxKB) * 1000 &&
            f.size >= Number(first.p.minKB) * 1000,
        ).length
      : 0;
  const [decision, decide] = useState<{ step: Step; files: File[] }>();
  if (!first) return null;
  if (results.length) {
    const start = total(files),
      end = total(results);
    const delta = start ? Math.round((100 * (start - end)) / start) : 0;
    return (
      <div className="outcome">
        <strong>
          <Check size={17} /> {results.length}{" "}
          {results.length === 1 ? "file" : "files"} ready
        </strong>
        <div>
          {!!start && (
            <>
              {bytes(start)} <ArrowRight size={15} />
            </>
          )}
          {bytes(end)}
          {delta !== 0 && (
            <b>
              {Math.abs(delta)}% {delta > 0 ? "smaller" : "larger"}
            </b>
          )}
        </div>
        <div className="quick-edits">
          {results.length > 1 && (
            <button onClick={onZip}>
              <FolderArchive size={15} />
              Download ZIP
            </button>
          )}
          <button disabled={!onSave} onClick={onSave}>
            <Bookmark size={15} />
            {onSave ? "Save steps" : "Saved"}
          </button>
          {steps.some((s) => s.p.maxKB) && (
            <button onClick={() => onAsk("Compress further")}>
              Compress further
            </button>
          )}
        </div>
      </div>
    );
  }
  if (matching && (decision?.step !== first || decision.files !== files))
    return (
      <div className="size-choice">
        {matching} of {files.length}{" "}
        {files.length === 1 ? "file already meets" : "files already meet"} the
        target. Keep their original formats and quality?
        <div className="quick-edits">
          <button
            onClick={() =>
              onUpdate(
                [
                  step("compress", { ...first.p, skip: "Keep originals" }),
                  ...steps.slice(1),
                ],
                "Files within the target will pass through compression unchanged.",
              )
            }
          >
            Skip them
          </button>
          <button onClick={() => decide({ step: first, files })}>
            Compress everything
          </button>
        </div>
      </div>
    );
  const kinds = new Set(files.map(fileKind));
  const kind = steps.reduce(
    (kind, s) => (s.id === "zip" ? kind : outputKind(s, kind)),
    kinds.size === 1 ? fileKind(files[0]) : "unknown",
  );
  // After a conversion, suggest tools that accept the intermediate result.
  const nextIdea =
    kind !== "unknown" && steps.length < 12
      ? suiteCandidates(preferred, kind, 1)
          .filter((id) => !steps.some((s) => s.id === id))
          .map((id) => ({
            tool: spec(id),
            steps: integrate(steps, [step(id)], ""),
          }))
          .find((next) => !conflict(files, next.steps))
      : undefined;
  const ideas: string[] = [];
  if (
    ["image", "video", "gif"].includes(kind) &&
    !steps.some((s) => s.id.endsWith("esize"))
  )
    ideas.push("Resize to 1080px");
  if (
    ["image", "pdf", "video", "audio", "gif"].includes(kind) &&
    !steps.some((s) => s.p.maxKB)
  )
    ideas.push(
      kind === "image" || kind === "pdf" ? "Under 500 KB" : "Under 5 MB",
    );
  if (kind === "video" && !steps.some((s) => s.id === "vMute"))
    ideas.push("Mute video");
  if (!steps.some((s) => s.id === "zip")) ideas.push("Zip everything");
  else if (steps.length > 1) ideas.push("Remove ZIP");
  if (!ideas.length && !nextIdea) return null;
  return (
    <div className="quick-edits">
      {nextIdea && (
        <button
          onClick={() =>
            onUpdate(nextIdea.steps, "Added " + nextIdea.tool.label + ".")
          }
        >
          {nextIdea.tool.label}
        </button>
      )}
      {ideas.map((idea) => (
        <button key={idea} onClick={() => onAsk(idea)}>
          {idea}
        </button>
      ))}
    </div>
  );
}
export function Assistant(
  props: AssistantProps & {
    issue?: string;
    folded: boolean;
    toggle: () => void;
  },
) {
  const {
    chat,
    files,
    results,
    busy,
    source,
    undo,
    redo,
    blocked,
    issue,
    folded,
    toggle,
  } = props;
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, busy, results.length, issue, folded]);
  const progress = busy.match(/^(\d+) \/ (\d+)/);
  return (
    <>
      <div className="assistant-heading">
        <div>
          <img src="/omniverto.svg" alt="" />
          <strong>Assistant</strong>
        </div>
        <button
          aria-label="Undo"
          title="Undo"
          disabled={!undo || !!busy}
          onClick={undo}
        >
          <Undo2 size={17} />
        </button>
        <button
          aria-label="Redo"
          title="Redo"
          disabled={!redo || !!busy}
          onClick={redo}
        >
          <Redo2 size={17} />
        </button>
        <button
          className="fold"
          aria-label={folded ? "Expand assistant" : "Collapse assistant"}
          aria-expanded={!folded}
          onClick={toggle}
        >
          <span className="mobile-panel-label">
            {folded ? "Chat" : "Steps"}
          </span>
          {folded ? (
            <PanelRightOpen size={18} />
          ) : (
            <PanelRightClose size={18} />
          )}
        </button>
      </div>
      <div className="request-body" ref={log}>
        <Inputs files={files} />
        <div role="log" aria-label="Conversation">
          {chat.map(({ request, reply }, i) => (
            <div key={i}>
              {request && <p>{request}</p>}
              {reply && !(issue === reply && i === chat.length - 1) && (
                <div className="answer">{reply}</div>
              )}
            </div>
          ))}
        </div>
        {busy ? (
          <div className="assistant-working">
            {busy}
            {progress && (
              <progress
                aria-label="Progress"
                value={Number(progress[1])}
                max={Number(progress[2])}
              />
            )}
          </div>
        ) : (
          !issue && !blocked && <Options {...props} />
        )}
      </div>
      <div className="planner-source">{source}</div>
    </>
  );
}
