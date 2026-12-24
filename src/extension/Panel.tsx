import { useEffect, useState, useRef } from "react";
import { catalog } from "../tools";
import { SmartUpload } from "./SmartUpload";
import { FileUp, Command } from "lucide-react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Settings,
  Search,
  Pin,
  Eye,
  EyeOff,
  Download,
  Square,
  ExternalLink,
  Plus,
  Check,
  Pipette,
} from "lucide-react";
import { useSuites, themes } from "../suites";
import { convertTimestamp } from "../text-conversions";
import { groups, pins, tools, sharedUtilities } from "./catalog";
import { pageAction, preview, qr, type Output } from "./actions";
import { convert, translate, contrast, eye } from "./utilities";
import { PermissionHelp } from "./Guide";
import { Picker, ResultPreview, CopyButton } from "./Results";
import { record } from "./record";
import { sendFile } from "./transfer";
import "@fontsource-variable/inter";
import "../design-system.css";
import "../controls.css";
import "./panel.css";
import { Picker as ControlPicker } from "../Controls";

const dummy = "https://omniverto.example";
const defaultWebsite = /^https:\/\//i.test(import.meta.env.VITE_SITE_URL || "")
  ? import.meta.env.VITE_SITE_URL
  : dummy;
const modes: Record<string, string[]> = {
  base64: ["Encode", "Decode"],
  format: ["Clean lines", "Unique lines", "One line"],
  case: ["lower", "UPPER", "Title", "kebab-case"],
};
const languages = [
  "en",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "hi",
  "ja",
  "ko",
  "zh",
  "ar",
  "nl",
  "ru",
  "tr",
  "bn",
  "ta",
  "vi",
  "pl",
  "uk",
  "th",
];
const recorders = ["mic", "audio", "gif"];
type Request = {
  tool: string;
  tabId: number;
  text?: string;
  src?: string;
  time: number;
};
type Prefs = { quick: string[]; hidden: string[] };
function FileResult({ file, send }: { file: File; send: () => void }) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <section className="file">
      {file.type.startsWith("image/") && <img src={url} alt={file.name} />}
      {file.type.startsWith("audio/") && <audio controls src={url} />}
      <div className="row">
        <a href={url} download={file.name}>
          <Download />
          {file.name}
        </a>
        <button onClick={send}>
          Send to Omniverto <ArrowUpRight />
        </button>
      </div>
    </section>
  );
}
function RecordingClock() {
  const [seconds, tick] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(
      () => tick(Math.floor((Date.now() - started) / 1000)),
      500,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="clock">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </div>
  );
}
function Panel() {
  const suites = useSuites(),
    suite = suites.active,
    theme = themes[suite.theme];
  const key = "browser-tools." + suite.id;
  const defaults = { quick: pins[suite.theme], hidden: [] as string[] };
  const [version, refresh] = useState(0);
  const prefs: Prefs =
    JSON.parse(localStorage.getItem(key) || "null") ?? defaults;
  useEffect(() => {
    void chrome.storage.local.set({ [key]: prefs });
  }, [key, version, suite.theme]);
  function save(next: Prefs) {
    localStorage.setItem(key, JSON.stringify(next));
    refresh(version + 1);
  }
  const [site, setSite] = useState<string>(() => {
    const saved = localStorage.getItem("website");
    return !saved || saved === dummy || saved === dummy + "/"
      ? defaultWebsite
      : saved;
  });
  const [menu, setMenu] = useState(false);
  const [id, setId] = useState(""),
    [search, setSearch] = useState(""),
    [input, setInput] = useState(""),
    [mode, setMode] = useState("");
  const [source, setSource] = useState("en"),
    [target, setTarget] = useState("es");
  const [fg, setFg] = useState("#15161b"),
    [bg, setBg] = useState("#ffeb55");
  const [width, setWidth] = useState(390),
    [height, setHeight] = useState(844);
  const [status, message] = useState(""),
    [error, warn] = useState(""),
    [out, result] = useState<Output>({});
  const [busy, setBusy] = useState(false),
    [stop, setStop] = useState<null | (() => void)>(null);
  const current = tools.find((t) => t[0] === id);
  const setting = sharedUtilities.get(id)?.fields[1];
  const textTool = current?.[3] === 3 && id !== "pageQR";
  const quick = prefs.quick
    .map((k) => tools.find((t) => t[0] === k)!)
    .filter(Boolean);
  const isRecording = recorders.includes(id);
  const working = busy || !!stop;
  function fail(e: unknown) {
    warn(e instanceof Error ? e.message : String(e));
    message("");
    setStop(null);
  }
  async function run(task: () => Promise<Output | void>) {
    setBusy(true);
    warn("");
    message("");
    try {
      const value = await task();
      if (value) {
        result(value);
        message("");
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  async function openApp(text = "") {
    const prompt = text.trim().slice(0, 2000);
    if (!prompt) {
      await chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
      return;
    }
    const response = await chrome.runtime.sendMessage({
      action: "askVerto",
      prompt,
    });
    if (response?.error) throw Error(response.error);
  }
  function openFileTool(tool: string) {
    void run(async () => {
      await chrome.tabs.create({
        url: chrome.runtime.getURL(
          "index.html?tool=" + encodeURIComponent(tool),
        ),
      });
    });
  }
  function execute(tool: string, src = "") {
    void run(async () => {
      message("Working…");
      const data = await pageAction(tool, message, src);
      if (tool === "sendImage" && data.files) await sendFile(data.files[0]);
      return data;
    });
  }
  function select(tool: string, request?: Request) {
    window.scrollTo(0, 0);
    setId(tool);
    result({});
    warn("");
    message("");
    setMode(sharedUtilities.get(tool)?.fields[1][2] || modes[tool]?.[0] || "");
    setInput(request?.text || "");
    setSearch("");
    if (
      !tool ||
      tool === "smart" ||
      tool === "settings" ||
      recorders.includes(tool) ||
      ["contrast", "viewport", "colour"].includes(tool)
    )
      return;
    if (tool === "plan") {
      void run(() => openApp(request?.text));
      setId("");
      return;
    }
    if (
      tool === "sendImage" ||
      tools.find((t) => t[0] === tool)?.[3] !== 3 ||
      tool === "pageQR"
    ) {
      execute(tool, request?.src);
      return;
    }
    if (tool === "time") {
      setInput(String(Math.floor(Date.now() / 1000)));
      return;
    }
    if (!request?.text)
      void run(async () => {
        try {
          const { text } = await pageAction("selection");
          if (text) setInput(text);
        } catch {
          /* Manual entry is always available. */
        }
      });
  }
  const latest = useRef({ select, quick, working });
  latest.current = { select, quick, working };
  useEffect(() => {
    void chrome.permissions
      .contains({ permissions: ["contextMenus"] })
      .then(setMenu);
    let alive = true;
    let previous = 0;
    async function receive() {
      const win = await chrome.windows.getCurrent();
      const k = "request-" + win.id;
      const req = (await chrome.storage.session.get(k))[k] as Request;
      if (!alive || !req || req.time <= previous) return;
      previous = req.time;
      await chrome.storage.session.remove(k);
      if (Date.now() - req.time > 15000 || latest.current.working) return;
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (tab.id !== req.tabId) return;
      const tool = req.tool.startsWith("quick-")
        ? latest.current.quick[Number(req.tool.slice(-1)) - 1]?.[0]
        : req.tool;
      if (tool) latest.current.select(tool, req);
    }
    const listen = (_: unknown, area: string) => {
      if (area === "session") void receive();
    };
    chrome.storage.onChanged.addListener(listen);
    void receive();
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(listen);
    };
  }, []);
  function pin(k: string) {
    const list = prefs.quick;
    save({
      hidden: prefs.hidden.filter((i) => i !== k),
      quick: list.includes(k) ? list.filter((i) => i !== k) : [...list, k],
    });
  }
  function move(index: number, d: number) {
    const list = [...prefs.quick];
    list.splice(index + d, 0, ...list.splice(index, 1));
    save({ ...prefs, quick: list });
  }
  function card([k, name, Icon, group]: (typeof tools)[number]) {
    return (
      <button className="tool" key={k} onClick={() => select(k)}>
        <span data-group={group}>
          <Icon />
        </span>
        {name}
      </button>
    );
  }
  function start() {
    void run(async () => {
      message("Allow access to start…");
      const finish = await record(
        id,
        (file) => {
          result({ files: [file] });
          setStop(null);
          message("");
        },
        fail,
      );
      setStop(() => finish);
      message("Recording · Keep this panel open");
    });
  }
  function textRun() {
    void run(async () => {
      if (!input.trim() && id !== "count") throw Error("Enter text first.");
      if (id === "textQR") return qr(input);
      if (id === "translate") {
        message("Preparing translation on this device…");
        return { text: await translate(input, source, target) };
      }
      if (id === "time") return convertTimestamp(input, mode);
      return { text: convert(id, input, mode) };
    });
  }
  const website =
    site === dummy || site === dummy + "/" ? "./index.html" : site;
  const query = search.trim().toLowerCase();
  const words = query.split(/\s+/);
  const fileMatches =
    !id && query
      ? catalog.filter(({ label }) =>
          words.every((word) => label.toLowerCase().includes(word)),
        )
      : [];
  function submitSearch() {
    const browserTool = visible.find(
      ([, label]) => label.toLowerCase() === query,
    );
    const file = fileMatches.find(({ label }) => label.toLowerCase() === query);
    if (query === "smart upload" || query === "smart") select("smart");
    else if (browserTool) select(browserTool[0]);
    else if (file) openFileTool(file.id);
    else if (words.length === 1 && visible.length) select(visible[0][0]);
    else if (words.length === 1 && fileMatches.length)
      openFileTool(fileMatches[0].id);
    else void run(() => openApp(search));
  }
  const visible = tools.filter(
    ([k, name]) =>
      !prefs.hidden.includes(k) &&
      words.every((word) => name.toLowerCase().includes(word)),
  );
  const match = tools.filter(([, name]) =>
    name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <main>
      <header>
        <div className="row">
          <button
            className="brand"
            title="Open local Omniverto"
            onClick={() => void openApp()}
          >
            <img src="./omniverto.svg" alt="" />
            omni<mark>verto</mark>
          </button>
          <div className="row">
            <a
              className="icon"
              aria-label="Open website"
              title="Open website"
              target="_blank"
              rel="noreferrer"
              href={website}
            >
              <ExternalLink />
            </a>
            <button
              className="icon"
              aria-label="Settings"
              disabled={working}
              onClick={() => select(id === "settings" ? "" : "settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
        {!id || id === "settings" ? (
          <div className="suite">
            <theme.Icon aria-hidden="true" />
            <ControlPicker
              label="Tool suite"
              value={suite.id}
              options={suites.all.map((s) => ({
                value: s.id,
                label: s.name,
                Icon: themes[s.theme].Icon,
              }))}
              onSelect={suites.select}
            />
          </div>
        ) : null}
        {id && (
          <div className="bar">
            <button
              className="icon"
              aria-label="Back"
              disabled={working}
              onClick={() => select("")}
            >
              <ArrowLeft />
            </button>
            <h1>
              {current?.[1] ||
                (id === "smart"
                  ? "Smart Upload"
                  : id === "settings"
                    ? "Settings"
                    : "Send image")}
            </h1>
            {current && (
              <button
                className="icon"
                aria-label="Pin tool"
                aria-pressed={prefs.quick.includes(id)}
                onClick={() => pin(id)}
              >
                <Pin />
              </button>
            )}
          </div>
        )}
        {(!id || id === "settings") && (
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder={id ? "Find a tool" : "Ask Verto or find a tool…"}
              aria-label={id ? "Find a tool" : "Ask Verto or find a tool"}
              maxLength={2000}
              onKeyDown={(e) => {
                if (
                  !id &&
                  query &&
                  !busy &&
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing
                )
                  submitSearch();
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!id ? (
        <>
          {query && (
            <button
              className="primary panel-plan"
              disabled={busy}
              onClick={() => void run(() => openApp(search))}
            >
              <Command />
              Create steps with Verto
              <ArrowUpRight />
            </button>
          )}
          <div className="launchers">
            {(!search ||
              "smart upload form".includes(search.toLowerCase())) && (
              <button
                className={suite.theme === "student" ? "primary" : "secondary"}
                onClick={() => select("smart")}
                aria-label="Smart Upload"
              >
                <span className="feature-icon">
                  <FileUp />
                </span>
                <span className="feature-copy">
                  <strong>Smart Upload</strong>
                  <small>Prepare form files</small>
                </span>
              </button>
            )}
            {(!search || "verto".includes(search.toLowerCase())) && (
              <button
                className="secondary"
                title="Ask Verto or find a tool · Alt + Shift + K"
                aria-label="Verto"
                onClick={async () => {
                  warn("");
                  const response = await chrome.runtime.sendMessage({
                    action: "verto",
                  });
                  if (response?.error) warn(response.error);
                }}
              >
                <span className="feature-icon">
                  <Command />
                </span>
                <span className="feature-copy">
                  <strong>Verto</strong>
                  <small>Ask or find tools</small>
                </span>
              </button>
            )}
          </div>
          {!search && quick.length > 0 && (
            <section className="quick">
              <div className="row">
                <h2>Quick access</h2>
                <button onClick={() => select("settings")}>Edit</button>
              </div>
              <div className="grid">{quick.map(card)}</div>
            </section>
          )}
          {!query && !visible.length && (
            <p>No tools here. Check your visibility settings.</p>
          )}
          {groups.map((title, i) => {
            const list = visible.filter((t) => t[3] === i);
            return list.length ? (
              <section key={title}>
                <h2>
                  {title} <small>{list.length}</small>
                </h2>
                <div className="grid">{list.map(card)}</div>
              </section>
            ) : null;
          })}
          {!!fileMatches.length && (
            <section className="file-matches">
              <h2>
                File tools <small>{fileMatches.length}</small>
              </h2>
              {fileMatches.map(({ id, label, Icon }) => (
                <button key={id} onClick={() => openFileTool(id)}>
                  <Icon />
                  {label}
                  <ArrowUpRight />
                </button>
              ))}
            </section>
          )}
          <footer>
            <button
              onClick={() =>
                void run(async () => {
                  const { text } = await pageAction("selection");
                  await openApp(text);
                })
              }
            >
              Send selection to Verto <ArrowUpRight />
            </button>
            <a href={website} target="_blank" rel="noreferrer">
              Visit Omniverto <ExternalLink />
            </a>
          </footer>
        </>
      ) : id === "smart" ? (
        <SmartUpload />
      ) : id === "settings" ? (
        <>
          <h2>Quick access</h2>
          <p>
            Pin and reorder tools for {suite.name}. Alt + Shift + K opens Verto.
            Alt + Shift + 1 and 2 open pinned tools. Assign a third shortcut in
            chrome://extensions/shortcuts.
          </p>
          {quick.map(([k, name], i) => (
            <div key={k} className="row item">
              <strong>
                {i + 1}. {name}
              </strong>
              <div className="row">
                <button
                  aria-label={"Move " + name + " up"}
                  disabled={!i}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  aria-label={"Move " + name + " down"}
                  disabled={i === quick.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </button>
                <button aria-label={"Unpin " + name} onClick={() => pin(k)}>
                  <Pin />
                </button>
              </div>
            </div>
          ))}
          <h2>Browser integration</h2>
          <PermissionHelp key={error} tool="settings" expanded={!!error} />
          <button
            className="secondary"
            aria-pressed={menu}
            onClick={() =>
              void run(async () => {
                if (menu) {
                  await chrome.contextMenus.removeAll();
                  await chrome.permissions.remove({
                    permissions: ["contextMenus"],
                  });
                  setMenu(false);
                } else {
                  const allowed = await chrome.permissions.request({
                    permissions: ["contextMenus"],
                  });
                  setMenu(allowed);
                  if (!allowed)
                    throw Error(
                      "Right-click tools are off. Enable them to grant menu access.",
                    );
                }
              })
            }
          >
            {menu ? <Check /> : <Plus />} Right-click tools
          </button>
          <h2>Visible tools</h2>
          {match.map(([k, name, Icon]) => {
            const shown = !prefs.hidden.includes(k);
            return (
              <div className="row item" key={k}>
                <strong>
                  <Icon />
                  {name}
                </strong>
                <div className="row">
                  <button
                    aria-pressed={prefs.quick.includes(k)}
                    aria-label={"Pin " + name}
                    onClick={() => pin(k)}
                  >
                    <Pin />
                  </button>
                  <button
                    aria-label={(shown ? "Hide " : "Show ") + name}
                    onClick={() =>
                      save({
                        quick: prefs.quick.filter((x) => x !== k),
                        hidden: shown
                          ? [...prefs.hidden, k]
                          : prefs.hidden.filter((x) => x !== k),
                      })
                    }
                  >
                    {shown ? <Eye /> : <EyeOff />}
                  </button>
                </div>
              </div>
            );
          })}
          <button className="secondary" onClick={() => save(defaults)}>
            Reset this suite’s tools
          </button>
          <h2>Website address</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const url = new URL(
                String(new FormData(e.currentTarget).get("url")),
              );
              if (url.protocol !== "https:") {
                warn("Use an HTTPS website.");
                return;
              }
              localStorage.setItem("website", url.href);
              setSite(url.href);
              message("Website saved.");
            }}
          >
            <input
              aria-label="Website address"
              name="url"
              type="url"
              required
              defaultValue={site}
            />
            <button className="primary">Save website</button>
          </form>
          {site.startsWith(dummy) && (
            <p>
              The website button opens the bundled app until you save a live
              HTTPS address.
            </p>
          )}
        </>
      ) : (
        <section className="editor">
          {!working &&
            (isRecording ||
              id === "format" ||
              /access|permission|toolbar|cannot access|not allowed/i.test(
                error,
              )) && (
              <PermissionHelp key={id + error} tool={id} expanded={!!error} />
            )}
          {id === "colour" ? (
            <Picker
              key={out.pickId}
              pick={() => execute(id)}
              initial={out.text?.split("\n")[0] ?? "#FFEB55"}
              busy={busy}
            />
          ) : isRecording ? (
            <>
              <p>
                {id === "gif"
                  ? "Record the current tab at 8 fps, up to 15 seconds and 640 px."
                  : "Record up to 10 minutes of audio as WebM."}
              </p>
              {stop && <RecordingClock />}
              <button
                className="primary"
                disabled={busy}
                onClick={stop || start}
              >
                {stop ? (
                  <>
                    <Square /> Stop recording
                  </>
                ) : (
                  "Start recording"
                )}
              </button>
            </>
          ) : id === "contrast" ? (
            <>
              {(
                [
                  ["Text", fg, setFg],
                  ["Background", bg, setBg],
                ] as const
              ).map(([label, color, set]) => (
                <div key={label} className="row item">
                  <label>
                    {label}{" "}
                    <input
                      type="color"
                      aria-label={label}
                      value={color}
                      onChange={(e) => set(e.target.value)}
                    />
                  </label>
                  {color}
                  <button
                    aria-label={"Pick " + label}
                    onClick={() => void run(async () => set(await eye()))}
                  >
                    <Pipette />
                  </button>
                </div>
              ))}
              <div className="sample" style={{ color: fg, background: bg }}>
                Aa
              </div>
              <div className="row">
                <strong>{contrast(fg, bg)}</strong>
                <CopyButton value={[fg, bg, contrast(fg, bg)].join("\n")} />
              </div>
            </>
          ) : id === "viewport" ? (
            <>
              <p>
                Open this URL again in a separate browser window. Sizes include
                browser borders.
              </p>
              <div className="row">
                <label>
                  Width
                  <input
                    type="number"
                    value={width}
                    onChange={(e) => setWidth(+e.target.value)}
                  />
                </label>
                <label>
                  Height
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(+e.target.value)}
                  />
                </label>
              </div>
              <button
                className="primary"
                onClick={() => void run(() => preview(width, height))}
              >
                Open preview
              </button>
            </>
          ) : textTool ? (
            <>
              <textarea
                aria-label="Input"
                placeholder={
                  id === "time"
                    ? "Unix timestamp or ISO date"
                    : "Select text on the page or paste it here"
                }
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  result({});
                }}
              />
              {id === "format" && (
                <button
                  className="secondary"
                  onClick={() =>
                    void run(async () => {
                      setInput(await navigator.clipboard.readText());
                      result({});
                    })
                  }
                >
                  Paste from clipboard
                </button>
              )}
              {id === "translate" && (
                <>
                  <p>
                    Chrome may need to download a language pack for local
                    translation.
                  </p>
                  <div className="row">
                    {(
                      [
                        ["From", source, setSource],
                        ["To", target, setTarget],
                      ] as const
                    ).map(([name, value, set]) => (
                      <label key={name}>
                        {name}
                        <ControlPicker
                          label={name}
                          value={value}
                          onSelect={set}
                          options={languages.map((l) => ({
                            value: l,
                            label:
                              new Intl.DisplayNames(["en"], {
                                type: "language",
                              }).of(l) ?? l,
                          }))}
                        />
                      </label>
                    ))}
                  </div>
                </>
              )}
              {setting && (
                <label>
                  {setting[1]}
                  <ControlPicker
                    label={setting[1]}
                    value={mode}
                    options={setting[3]!.map((value) => ({
                      label: value,
                      value,
                    }))}
                    onSelect={(value) => {
                      setMode(value);
                      result({});
                    }}
                  />
                </label>
              )}
              {modes[id] && (
                <div className="modes">
                  {modes[id].map((m) => (
                    <button
                      key={m}
                      aria-pressed={mode === m}
                      onClick={() => {
                        setMode(m);
                        result({});
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <button className="primary" disabled={busy} onClick={textRun}>
                {(
                  {
                    json: "Validate & format",
                    translate: "Translate",
                    textQR: "Create QR code",
                    count: "Count",
                    format: "Format text",
                  } as Record<string, string>
                )[id] || "Convert"}
              </button>
            </>
          ) : (
            <button
              className="primary"
              disabled={busy}
              onClick={() => execute(id)}
            >
              {busy ? "In progress…" : error ? "Try again" : "Run again"}
            </button>
          )}
          {id !== "colour" && out.text !== undefined && (
            <ResultPreview id={id} out={out} />
          )}
          {out.files?.map((file) => (
            <FileResult
              key={file.name}
              file={file}
              send={() => void run(() => sendFile(file))}
            />
          ))}
        </section>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Panel />);
