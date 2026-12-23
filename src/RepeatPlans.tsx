import { Bookmark, Clock3, Download, RotateCcw, X } from "lucide-react";
import { canReuse, freshChoice } from "./reuse";
import { spec, type Step } from "./tools";
import type { RepeatPlan } from "./quick-tools";
import { quickHomeNotes, resizeTarget, imageFormatLabel } from "./quick-image";
import "./repeat-plans.css";

function settings(item: Step) {
  const { id, p } = item;
  if (id === "resize") return resizeTarget(p) + " · " + p.fit;
  if (id === "convert")
    return (
      imageFormatLabel(p.format) +
      (p.format === "png" ? "" : " · " + p.quality + "% quality")
    );
  if (id === "zip") return p.name + ".zip";
  const fresh = freshChoice(id);
  const values = spec(id).fields.flatMap(([key, label]) => {
    if (fresh && !canReuse(item, key)) return [];
    if (key === "data") return ["Use uploaded file"];
    if (!p[key]) return [label + " required"];
    const value =
      key === "format"
        ? p[key].toUpperCase()
        : ["width", "height"].includes(key) && p[key] === "0"
          ? "Auto"
          : p[key];
    return [label + " " + value];
  });
  if (fresh) values.push(fresh);
  return values.join(" · ");
}

type Props = {
  plans: RepeatPlan[];
  files: File[];
  busy: string;
  message: string;
  close: () => void;
  edit: (steps: Step[]) => void;
  download: (steps: Step[]) => void;
};

export function RepeatPlans({
  plans,
  files,
  busy,
  message,
  close,
  edit,
  download,
}: Props) {
  return (
    <article className="quick-choice repeat-choice">
      <div className="top">
        <span>
          <RotateCcw size={22} />
        </span>
        <div>
          <h2>Use again</h2>
          <small>
            {files.length === 1
              ? files[0].name
              : files.length + " selected files"}
          </small>
        </div>
        <button aria-label="Close" disabled={!!busy} onClick={close}>
          <X size={19} />
        </button>
      </div>
      <p>Bookmarks stay on this device. Recent steps clear when you reload.</p>
      <div className="quick-scroll">
        {plans.map(({ steps, saved }, i) => {
          const Source = saved ? Bookmark : Clock3;
          const ready = steps.every(({ id }) =>
            ["resize", "convert", "zip", "rotate", "flip"].includes(id),
          );
          const notes = quickHomeNotes(steps);
          return (
            <section key={i}>
              <div className="repeat-source">
                <Source size={15} />
                {saved ? "Bookmark" : "Recent · this tab"}
              </div>
              <ol>
                {steps.map((item, index) => {
                  const { Icon, label, color } = spec(item.id);
                  const detail = settings(item);
                  return (
                    <li key={index}>
                      <span className={"badge " + color}>
                        <Icon size={17} />
                      </span>
                      <div>
                        <strong>{label}</strong>
                        {detail && <p>{detail}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
              {notes.length > 0 && <p>{notes.join(" ")}</p>}
              <div className="repeat-actions">
                <button
                  className={ready ? "pill" : "primary"}
                  disabled={!!busy}
                  onClick={() => edit(steps)}
                >
                  {ready ? "Edit steps" : "Review settings"}
                </button>
                {ready && (
                  <button
                    className="primary"
                    disabled={!!busy}
                    onClick={() => download(steps)}
                  >
                    <Download size={16} />
                    Run &amp; download
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {busy && <p role="status">{busy}</p>}
      {message && <p role="alert">{message}</p>}
    </article>
  );
}
