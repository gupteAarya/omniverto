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

function RecentRow({ file, preview }: { file: File; preview: () => void }) {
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
            KB
          </small>
        </span>
      </button>
      <a href={url} download={file.name} aria-label={"Download " + file.name}>
        <Download size={18} />
      </a>
    </li>
  );
}

export function Recents({
  files,
  preview,
  browse,
  clear,
}: {
  files: File[];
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
        {files.length > 0 && <button onClick={clear}>Clear list</button>}
      </div>
      {files.length ? (
        <>
          <p>Newest first. Reloading or closing this tab clears the list.</p>
          <ul className="library-list">
            {files.map((f, i) => (
              <RecentRow key={i + f.name} file={f} preview={() => preview(f)} />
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
    </section>
  );
}
