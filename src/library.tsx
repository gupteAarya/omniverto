import { SupportLink } from "./SupportLink";
import type { RecentOutput } from "./quick-tools";
import { planName } from "./reuse";
import type { Step } from "./tools";
import { Toggle } from "./Controls";
import { canPlan, modelMessages, type ModelStatus } from "./agent";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  File,
  Clock3,
  Bookmark,
  LockKeyhole,
  LayoutGrid,
  Sparkles,
  Sun,
} from "lucide-react";

export function PaperFolder({
  kind,
}: {
  kind: "recent" | "saved" | "device" | "upload";
}) {
  const Mark = {
    recent: Clock3,
    saved: Bookmark,
    device: LockKeyhole,
    upload: null,
  }[kind];
  return (
    <div className={"paper-folder " + kind} aria-hidden="true">
      <i />
      <i />
      <div>{Mark ? <Mark /> : <img src="./omniverto.svg" alt="" />}</div>
    </div>
  );
}

function RecentRow({
  file,
  preview,
  plan,
  save,
}: {
  file: File;
  preview: () => void;
  plan: Step[];
  save?: () => void;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const format = file.name.split(".").pop()?.toUpperCase();
  return (
    <li className="recent-row">
      <button className="recent-file" onClick={preview}>
        <span className="file-mark">
          {/^image\/(png|jpeg|gif|webp)$/.test(file.type) && url ? (
            <img src={url} alt="" />
          ) : (
            <File />
          )}
        </span>
        <span>
          <strong>{file.name}</strong>
          <small>
            {format} ·{" "}
            {new Intl.NumberFormat(undefined, {
              maximumFractionDigits: 1,
            }).format(file.size / 1000)}{" "}
            KB · {planName(plan)}
          </small>
        </span>
      </button>
      <button
        className="recent-save"
        disabled={!save}
        onClick={save}
        aria-label={
          (save ? "Bookmark steps for " : "Bookmarked steps for ") + file.name
        }
        title={save ? "Bookmark steps" : "Bookmarked"}
      >
        <Bookmark size={17} fill={save ? "none" : "currentColor"} />
      </button>
      <a href={url} download={file.name} aria-label={"Download " + file.name}>
        <Download size={18} />
      </a>
    </li>
  );
}

export function Recents({
  history,
  savedKeys,
  save,
  preview,
  browse,
  clear,
}: {
  history: RecentOutput[];
  savedKeys: Set<string>;
  save: (plan: Step[]) => void;
  preview: (f: File) => void;
  browse: () => void;
  clear: () => void;
}) {
  return (
    <section className="library-page" data-view-entrance>
      <div className="library-title">
        <h1>
          <span className="highlight">Recents</span>
        </h1>
        {history.length > 0 && <button onClick={clear}>Clear list</button>}
      </div>
      {history.length ? (
        <>
          <p>Newest first. Reloading or closing this tab clears the list.</p>
          <ul className="library-list">
            {history.map(({ file, run }, i) => (
              <RecentRow
                key={i + file.name}
                file={file}
                preview={() => preview(file)}
                plan={run.steps}
                save={
                  savedKeys.has(JSON.stringify(run.steps))
                    ? undefined
                    : () => save(run.steps)
                }
              />
            ))}
          </ul>
        </>
      ) : (
        <div className="recent-empty">
          <PaperFolder kind="recent" />
          <h2>No recent files yet</h2>
          <p>
            Your finished files appear here until you close or reload this tab.
          </p>
          <button onClick={browse}>
            Browse tools <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

type Setting = readonly [boolean, (enabled: boolean) => void];
export function SettingsPage({
  startPage,
  ai,
  glow,
  status,
}: {
  startPage: Setting;
  ai: Setting;
  glow: Setting;
  status: ModelStatus;
}) {
  const rows = [
    {
      title: "Open All tools by default",
      description:
        "Start in the tool directory when you open Omniverto. Turn off to start on Home.",
      icon: LayoutGrid,
      setting: startPage,
    },
    {
      title: "On-device AI for Verto",
      description: modelMessages[status],
      icon: Sparkles,
      setting: ai,
      disabled: !canPlan(status),
    },
    {
      title: "Input glow",
      description: "Show a moving yellow highlight around the instruction bar.",
      icon: Sun,
      setting: glow,
    },
  ];
  return (
    <section className="library-page" data-view-entrance>
      <div className="library-title">
        <h1>
          <span className="highlight">Settings</span>
        </h1>
      </div>
      <p>
        Your preferences are saved in this browser.{" "}
        {location.protocol !== "chrome-extension:" && (
          <a
            style={{ color: "inherit" }}
            href="?welcome"
            target="_blank"
            rel="noopener"
          >
            Visit the welcome page
          </a>
        )}
      </p>
      <div className="library-list">
        {rows.map(({ title, description, icon: Icon, setting, disabled }) => (
          <label className="setting-row" key={title}>
            <span className="setting-icon">
              <Icon size={20} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <Toggle
              aria-label={title}
              checked={setting[0]}
              disabled={disabled}
              onChange={(e) => setting[1](e.target.checked)}
            />
          </label>
        ))}
      </div>
      {location.protocol !== "chrome-extension:" && (
        <p className="support-note">
          <SupportLink />
          <small>
            Help keep the tools free with a one-time or monthly contribution on
            Buy Me a Coffee.
          </small>
        </p>
      )}
    </section>
  );
}
