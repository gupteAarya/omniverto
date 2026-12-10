import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  Plus,
  ArrowUp,
  X,
  ChevronDown,
  ChevronLeft,
  Download,
  Check,
  LockKeyhole,
  File as FileIcon,
  Sparkles,
  Search,
  Trash2,
} from "lucide-react";
import { catalog, spec, step, type Step } from "./tools";
import { plan } from "./agent";
import { run } from "./engine";
import "./style.css";
import { groups } from "./directory";
const size = (b: number) =>
  b >= 1e6 ? (b / 1e6).toFixed(2) + " MB" : (b / 1000).toFixed(1) + " KB";
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));
function Result({ f }: { f: File }) {
  const [url, setUrl] = useState(""),
    [text, setText] = useState("");
  useEffect(() => {
    setText("");
    const u = URL.createObjectURL(f);
    setUrl(u);
    if (/text|json/.test(f.type)) f.slice(0, 2000).text().then(setText);
    return () => URL.revokeObjectURL(u);
  }, [f]);
  return (
    <div className="output">
      {/^image\/(png|jpeg|gif|webp)$/.test(f.type) && (
        <img src={url} alt={"Preview of " + f.name} />
      )}
      {f.type === "application/pdf" && (
        <a href={url} target="_blank" rel="noreferrer">
          Preview PDF
        </a>
      )}
      {f.type.startsWith("video/") && <video src={url} controls />}
      {f.type.startsWith("audio/") && <audio controls src={url} />}
      {text && <pre>{text}</pre>}
      {!/^(image\/(png|jpeg|gif|webp)|video\/|audio\/|text\/|application\/(pdf|json))/.test(
        f.type,
      ) && (
        <p>
          File preview · {f.name.split(".").pop()?.toUpperCase()} ·{" "}
          {size(f.size)}. Download to inspect the contents.
        </p>
      )}
      <a className="line" href={url} download={f.name}>
        <Download size={18} />
        <span>{f.name}</span>
        {size(f.size)}
      </a>
    </div>
  );
}
function describe({ id, p }: Step) {
  switch (id) {
    case "resize":
      return (
        (p.width === "0" ? "Auto" : p.width) +
        " × " +
        (p.height === "0" ? "auto" : p.height) +
        " px"
      );
    case "compress":
      return (
        (p.minKB === "0" ? "Up to " : p.minKB + "–") +
        p.maxKB +
        " KB" +
        " · " +
        p.format.toUpperCase() +
        " for images"
      );
    case "convert":
      return "Export as " + p.format.toUpperCase();
    case "rename":
      return "Apply " + p.pattern;
    case "zip":
      return "Bundle as " + p.name + ".zip";
    case "rotate":
      return p.degrees + "° clockwise";
    default:
      return spec(id).hint;
  }
}
function App() {
  const [files, F] = useState<File[]>([]),
    [steps, S] = useState<Step[]>([]),
    [results, R] = useState<File[]>([]),
    [history, H] = useState<File[]>([]);
  const [panel, setPanel] = useState(""),
    [modal, setModal] = useState("");
  const [toolSearch, setToolSearch] = useState("");
  const [allSearch, setAllSearch] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const view = modal || panel;
  function V(next: string) {
    if (["work", "results", "planning"].includes(next)) {
      setPanel(next);
      setModal("");
    } else if (next) setModal(next);
    else if (modal) setModal("");
    else setPanel("");
  }
  const [query, Q] = useState(() => {
      try {
        return decodeURIComponent(location.hash.slice(1)).slice(0, 2000);
      } catch {
        return "";
      }
    }),
    [message, M] = useState(""),
    [busy, B] = useState(""),
    [source, A] = useState(""),
    [model, T] = useState(false),
    [status, U] = useState("unavailable"),
    [drag, D] = useState(false);
  const [preview, setPreview] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (location.hash) window.history.replaceState(null, "", location.pathname);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      gsap.from(".tile", {
        opacity: 0,
        y: 10,
        duration: 0.38,
        stagger: { each: 0.004, from: "start" },
        clearProps: "all",
      });
    (window as any).LanguageModel?.availability()
      .then((s: string) => {
        U(s);
        T(s === "available");
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  const activeStep = Number(busy.match(/^(\d+) \//)?.[1] || 0);
  useEffect(() => {
    if (!panel || modal) return;
    const card = document.querySelector(".workflow");
    if (!card) return;
    if (message)
      card
        .querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "nearest" });
    else if (panel === "planning" || activeStep)
      card
        .querySelector(panel === "planning" ? ".step:last-child" : ".running")
        ?.scrollIntoView({ block: "nearest" });
    else if (panel === "results") card.scrollTop = 0;
  }, [panel, modal, message, steps.length, activeStep]);
  function show(v: string) {
    V(v);
    M("");
  }
  function selectCategory(category: string) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  }
  const homeGroups = Object.entries(groups)
    .filter(
      ([category]) =>
        selectedCategories.length === 0 ||
        selectedCategories.includes(category),
    )
    .map(
      ([category, ids]) =>
        [
          category,
          ids
            .map(spec)
            .filter((tool) =>
              tool.label.toLowerCase().includes(toolSearch.toLowerCase()),
            ),
        ] as const,
    )
    .filter(([, tools]) => tools.length > 0);
  const allGroups = Object.entries(groups)
    .map(
      ([category, ids]) =>
        [
          category,
          ids
            .map(spec)
            .filter((tool) =>
              tool.label.toLowerCase().includes(allSearch.toLowerCase()),
            ),
        ] as const,
    )
    .filter(([, tools]) => tools.length > 0);
  const toolsForHome = selectedCategories.length
    ? homeGroups
    : [
        [
          "",
          catalog.filter((tool) =>
            tool.label.toLowerCase().includes(toolSearch.toLowerCase()),
          ),
        ] as const,
      ];
  function add(list: FileList | null) {
    if (!list?.length || busy) return;
    F([...files, ...Array.from(list)]);
    R([]);
    M("");
  }
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (!busy && e.clipboardData?.files.length) {
        e.preventDefault();
        add(e.clipboardData.files);
        if (panel === "results") V("work");
      }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [busy, files, panel]);
  function choose(id: string) {
    S([step(id)]);
    A("");
    R([]);
    show("work");
  }
  function change(next: Step[]) {
    S(next);
    R([]);
    M("");
  }
  async function ask() {
    if (busy) return;
    V("planning");
    S([]);
    R([]);
    A(model ? "On-device AI" : "Quick commands");
    B("Matching your request to available tools…");
    M("");
    try {
      const result = await plan(query, files, model, (status, partial) => {
        B(status);
        S(partial);
      }).catch(async (error) => {
        if (!model) throw error;
        S([]);
        A("Quick commands");
        const fallback = await plan(query, files, false);
        return { ...fallback, source: "AI unavailable · " + fallback.source };
      });
      S(result.steps);
      A(result.source);
      R([]);
      show("work");
    } catch (e) {
      S(steps);
      R(results);
      A(source);
      V(panel);
      M(err(e));
    } finally {
      B("");
    }
  }
  async function process(zip = false) {
    M("");
    B("Starting…");
    try {
      const out = await run(
        zip ? results : files,
        zip ? [step("zip")] : steps,
        B,
      );
      R(out);
      H((h) => [...out, ...h].slice(0, 20));
      V("results");
    } catch (e) {
      M(err(e));
    } finally {
      B("");
    }
  }
  const upload = (
    <button
      type="button"
      aria-label="Add files"
      disabled={!!busy}
      className="pill"
      onClick={() => picker.current?.click()}
    >
      <Plus size={19} /> Add files
    </button>
  );
  const list = (
    <div className="filelist" aria-label="Selected files">
      {files.map((f, i) => (
        <div key={i} className="line">
          <FileIcon size={16} />
          <button
            type="button"
            disabled={!!busy}
            title={"Preview " + f.name}
            onClick={() => {
              setPreview(f);
              show("original");
            }}
          >
            <span>{f.name}</span>
          </button>
          <small>{size(f.size)}</small>
          {i > 0 && (
            <button
              type="button"
              disabled={!!busy}
              aria-label="Move file earlier"
              onClick={() => {
                const a = files.slice();
                a.splice(i - 1, 0, ...a.splice(i, 1));
                F(a);
                if (panel === "results") V("work");
              }}
            >
              <ChevronLeft size={17} />
            </button>
          )}
          <button
            type="button"
            disabled={!!busy}
            aria-label="Remove file"
            onClick={() => {
              F(files.filter((_, j) => j !== i));
              if (panel === "results") V("work");
            }}
          >
            <X size={17} />
          </button>
        </div>
      ))}
    </div>
  );
  const content = (
    <article>
      <div className="top">
        <h2>
          {
            {
              original: "Original file",
              tools: "All tools",
              recent: "Recent files",
              work: "Your workflow",
              extension: "Chrome extension",
              privacy: "On-device processing",
              planning: "Building workflow",
              results: "Ready to download",
            }[view]
          }
        </h2>
        <button disabled={!!busy} aria-label="Close" onClick={() => show("")}>
          <X />
        </button>
      </div>
      <fieldset disabled={!!busy}>
        {view === "original" && preview && <Result f={preview} />}
        {view === "privacy" && (
          <>
            <p>
              Files stay in this tab. Closing it clears the session. No account
              or API key is needed.
            </p>
            <p>
              Quick commands recognize common instructions like “Resize to
              800px, convert to JPG and zip”. Always review the steps before
              running.
            </p>
            <label className="line">
              <input
                type="checkbox"
                checked={model}
                disabled={status === "unavailable"}
                onChange={(e) => T(e.target.checked)}
              />{" "}
              Use Chrome’s local AI
            </label>
            <p>
              Model status · {status}. Chrome may download a model on first use.
              Only the instruction and file types go to the local planner.
            </p>
          </>
        )}
        {view === "extension" && (
          <>
            <p>
              Run <code>npm run build</code>, open chrome://extensions, enable
              Developer mode and load the unpacked <code>dist</code> folder.
            </p>
            <p>
              Select file requirements on a page and click the extension icon to
              open omniverto with those instructions. Check the plan, add files
              and download your results.
            </p>
          </>
        )}
        {(view === "work" || view === "planning") && (
          <>
            <div className="caption" role="status">
              <Sparkles size={16} />
              {source || "Manual"} ·{" "}
              {busy ||
                steps.length +
                  " step" +
                  (steps.length === 1 ? "" : "s") +
                  " ready to review"}
            </div>
            <div className="sequence">
              {steps.map(({ id, p }, i) => (
                <details
                  className={"step" + (activeStep === i + 1 ? " running" : "")}
                  style={{
                    animationDelay: source.startsWith("Quick")
                      ? i * 0.105 + "s"
                      : "0s",
                  }}
                  key={i + id}
                  open={steps.length === 1 && view === "work"}
                >
                  <summary>
                    <span className={"badge " + spec(id).color}>
                      {activeStep > i + 1 ? <Check size={16} /> : i + 1}
                    </span>
                    <strong>{spec(id).label}</strong>
                    <span className="brief">{describe(steps[i])}</span>
                    <ChevronDown size={16} />
                  </summary>
                  {steps.length > 1 && (
                    <div className="top">
                      <button
                        aria-label="Remove step"
                        onClick={() => change(steps.filter((_, j) => j !== i))}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                  <p>{spec(id).hint}</p>
                  <div className="fields">
                    {spec(id).fields.map(([k, label, , options]) => {
                      const edit = (v: string) =>
                        change(
                          steps.map((s, j) =>
                            i === j ? { id, p: { ...p, [k]: v } } : s,
                          ),
                        );
                      return (
                        <label key={k}>
                          {label}
                          {options ? (
                            <select
                              value={p[k]}
                              onChange={(e) => edit(e.target.value)}
                            >
                              {options.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={
                                k.toLowerCase().includes("password")
                                  ? "password"
                                  : "text"
                              }
                              autoComplete={
                                k.toLowerCase().includes("password")
                                  ? "new-password"
                                  : undefined
                              }
                              value={p[k]}
                              onChange={(e) => edit(e.target.value)}
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
            {view === "work" && (
              <>
                <div className="actions">
                  <select
                    aria-label="Add step"
                    value=""
                    onChange={(e) => change([...steps, step(e.target.value)])}
                  >
                    <option disabled value="">
                      + Add step
                    </option>
                    {catalog
                      .filter((t) => t.id !== "qr")
                      .map((t) => (
                        <option value={t.id} key={t.id}>
                          {t.label}
                        </option>
                      ))}
                  </select>
                  <button className="primary" onClick={() => process()}>
                    <Check size={17} /> Run{" "}
                    {steps.length > 1 ? "workflow" : "tool"}
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {(view === "results" || view === "recent") && (
          <>
            {view === "recent" && (
              <p>
                {history.length
                  ? "Available until you close or reload this tab."
                  : "Files you create in this tab will appear here."}
              </p>
            )}
            {(view === "recent" ? history : results).map((f, i) => (
              <Result key={i + f.name} f={f} />
            ))}
            {view === "recent" ? (
              <button onClick={() => H([])}>Clear recent</button>
            ) : (
              <div className="actions">
                <button onClick={() => show("work")}>Edit steps</button>
                {results.length > 1 && (
                  <button onClick={() => process(true)}>Bundle ZIP</button>
                )}
                <button
                  className="primary"
                  onClick={() => {
                    F(results);
                    Q("");
                    show("");
                  }}
                >
                  Use results
                </button>
              </div>
            )}
          </>
        )}
      </fieldset>
      {busy && view === "results" && <p role="status">{busy}</p>}
      {message && <p role="alert">{message}</p>}
    </article>
  );
  return (
    <main
      className={
        panel ? (panel === "tools" ? "tools-page" : "workspace") : "home-page"
      }
      onDragOver={(e) => {
        e.preventDefault();
        D(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) D(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        D(false);
        add(e.dataTransfer.files);
        if (!busy && view === "results" && e.dataTransfer.files.length)
          show("work");
      }}
    >
      <input
        hidden
        multiple
        type="file"
        ref={picker}
        onChange={(e) => {
          add(e.target.files);
          if (panel === "results") V("work");
          e.target.value = "";
        }}
      />
      <div className={!panel ? "home-overlay" : "app-header"}>
        <header inert={!!busy}>
          <div className="brand">
            <svg viewBox="0 0 42 42" width="36" aria-hidden>
              <path
                fillRule="evenodd"
                d="M17 2H40V24Q40 40 24 40H17Q2 40 2 24V17Q2 2 17 2M18 14Q14 14 14 19V24Q14 28 19 28H23Q28 28 28 23V19L27 17L33 11V16H36V6H26V9H31L24 15L22 14Z"
              />
            </svg>
            <span>
              omni<span className="brand-accent">verto</span>
            </span>
          </div>
          <nav className="glass">
            <button
              className={!panel ? "active" : ""}
              onClick={() => {
                setPanel("");
                setModal("");
              }}
            >
              Home
            </button>
            <button
              className={panel === "tools" ? "active" : ""}
              onClick={() => {
                M("");
                setPanel("tools");
                setModal("");
              }}
            >
              All tools
            </button>
            <button onClick={() => show("recent")}>Recent</button>
            <button onClick={() => show("extension")}>Chrome extension</button>
          </nav>
          <button className="privacy" onClick={() => show("privacy")}>
            <LockKeyhole size={16} /> On device
          </button>
        </header>
        {!panel && (
          <>
            <h1>
              All your file tools{" "}
              <span className="highlight">in one place</span>.
            </h1>
            <p className="home-description">
              <span>Convert, compress and transform anything.</span>
              <span className="description-divider" aria-hidden="true" />
              <span>
                {catalog.length} tools · {Object.keys(groups).length} categories
              </span>
            </p>
            <div className="home-controls">
              <div
                className="home-filters"
                aria-label="Filter tools by category"
              >
                <button
                  type="button"
                  aria-pressed={!selectedCategories.length}
                  className={!selectedCategories.length ? "selected" : ""}
                  onClick={() => setSelectedCategories([])}
                >
                  All
                </button>
                {Object.keys(groups).map((category) => (
                  <button
                    type="button"
                    key={category}
                    aria-pressed={selectedCategories.includes(category)}
                    className={
                      selectedCategories.includes(category) ? "selected" : ""
                    }
                    onClick={() => selectCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <form
                className="glass dock"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask();
                }}
              >
                {!!files.length && list}
                <div className="entry">
                  {upload}
                  <input
                    disabled={!!busy}
                    aria-label="File instructions"
                    placeholder="What would you like to do?"
                    value={query}
                    onChange={(e) => Q(e.target.value)}
                  />
                  <button
                    className="send"
                    disabled={!!busy}
                    aria-label="Plan request"
                  >
                    {busy ? "…" : <ArrowUp />}
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </div>
      {!panel && (
        <div
          className="directory home-tools"
          aria-label="Tools grid"
          tabIndex={0}
        >
          {toolsForHome.map(([category, tools]) => (
            <section className="category" key={category}>
              {selectedCategories.length > 0 && (
                <h2>
                  {category} <small>{tools.length}</small>
                </h2>
              )}
              <div className="grid">
                {tools.map(({ id, label, Icon, color }) => (
                  <button
                    key={id}
                    data-tool={id}
                    className={"tile " + color}
                    onClick={() => choose(id)}
                  >
                    <div className="symbol">
                      <Icon />
                      <Icon />
                    </div>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          {homeGroups.length === 0 && (
            <p className="empty-tools">No tools match “{toolSearch}”.</p>
          )}
        </div>
      )}
      {panel === "tools" && !modal && (
        <section className="all-tools-view" aria-label="All tools">
          <div className="all-tools-header">
            <h1>All tools</h1>
            <label className="glass search-tools">
              <Search size={19} />
              <input
                aria-label="Search all tools"
                placeholder="Search all tools"
                value={allSearch}
                onChange={(e) => setAllSearch(e.target.value)}
              />
            </label>
            <div
              className="all-filters"
              aria-label="Filter all tools by category"
            >
              <button
                className={!selectedCategories.length ? "selected" : ""}
                onClick={() => setSelectedCategories([])}
              >
                All
              </button>
              {Object.keys(groups).map((category) => (
                <button
                  aria-pressed={selectedCategories.includes(category)}
                  className={
                    selectedCategories.includes(category) ? "selected" : ""
                  }
                  onClick={() => selectCategory(category)}
                  key={category}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
          <div className="all-tools-scroll">
            <div className="directory all-tools-directory">
              {allGroups
                .filter(
                  ([category]) =>
                    !selectedCategories.length ||
                    selectedCategories.includes(category),
                )
                .map(([category, tools], index) => (
                  <fieldset
                    className="category outlined-category"
                    id={"all-group-" + index}
                    key={category}
                  >
                    <legend>
                      <span>{category}</span>
                      <small>{tools.length}</small>
                    </legend>
                    <div className="grid">
                      {tools.map(({ id, label, Icon, color }) => (
                        <button
                          key={id}
                          data-tool={id}
                          className={"tile " + color}
                          onClick={() => choose(id)}
                        >
                          <div className="symbol">
                            <Icon />
                            <Icon />
                          </div>
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
              {!allGroups.length && (
                <p className="empty-tools">No tools match “{allSearch}”.</p>
              )}
            </div>
          </div>
        </section>
      )}
      {panel && panel !== "tools" && !modal && (
        <section className="workflow glass" aria-label="Workflow">
          {content}
        </section>
      )}
      {panel !== "tools" && panel !== "" && (
        <footer inert={!panel}>
          {!view && message && <p role="alert">{message}</p>}
          <form
            className={"glass dock" + (files.length ? " has-files" : "")}
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            {!!files.length && list}
            <div className="entry">
              {upload}
              <input
                disabled={!!busy}
                aria-label="File instructions"
                placeholder="What would you like to do?"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <button
                type="button"
                disabled={!!busy}
                title="Command settings"
                aria-label="Command settings"
                onClick={() => show("privacy")}
                className={model ? "active" : ""}
              >
                <Sparkles size={20} />
              </button>
              <button
                className="send"
                disabled={!!busy}
                aria-label="Plan request"
              >
                {busy ? "…" : <ArrowUp />}
              </button>
            </div>
          </form>
        </footer>
      )}
      {drag && <div className="drop">Drop your files here</div>}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) show("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) show("");
        }}
      >
        {modal && content}
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
