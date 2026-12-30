import { SupportLink } from "./SupportLink";
import { pageTitle, toolPath } from "./tool-routes";
import { useState, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Check,
  Search,
  Music2,
  Play,
  FileUp,
  RotateCcw,
  CodeXml,
} from "lucide-react";
import { themes, keys, type Theme } from "./suites";
import {
  tools as browserTools,
  groups as browserGroups,
} from "./extension/catalog";
import { catalog, searchTools, spec, type DirectoryTool } from "./tools";
import "@fontsource-variable/inter";
import "./design-system.css";
import "./welcome.css";

const repository = "https://github.com/gupteAarya/omniverto";
const shortcuts = ["merge", "resize", "trim", "aConvert"];

function LightWaves() {
  return (
    <svg
      className="light-waves"
      aria-hidden="true"
      viewBox="0 0 1440 680"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="blue-glass" x2=".28" y2="1">
          <stop stopColor="#fff" stopOpacity=".96" />
          <stop offset=".08" stopColor="#94dcff" stopOpacity=".8" />
          <stop offset=".32" stopColor="#689cff" stopOpacity=".36" />
          <stop offset=".63" stopColor="#b4acff" stopOpacity=".12" />
          <stop offset="1" stopColor="#fff" stopOpacity=".53" />
        </linearGradient>
        <linearGradient id="rose-glass" x1=".95" y1="0" x2=".69" y2="1">
          <stop stopColor="#ffefce" />
          <stop offset=".09" stopColor="#ffc6cd" />
          <stop offset=".38" stopColor="#ee86cc" stopOpacity=".35" />
          <stop offset=".72" stopColor="#6c7fff" stopOpacity=".13" />
          <stop offset="1" stopColor="#e0faff" stopOpacity=".54" />
        </linearGradient>
        <linearGradient id="pearl" x2="1" y2=".1">
          <stop stopColor="#fff" stopOpacity=".8" />
          <stop offset=".13" stopColor="#a0cdff" stopOpacity=".26" />
          <stop offset=".5" stopColor="white" stopOpacity=".88" />
          <stop offset=".84" stopColor="#e7cdff" stopOpacity=".15" />
          <stop offset="1" stopColor="white" stopOpacity=".86" />
        </linearGradient>
      </defs>
      <path
        fill="url(#blue-glass)"
        stroke="#ffffffb0"
        strokeWidth="2"
        d="M-60 82 C320 119 220 594 755 484 S1310 165 1530 262 V750H-60Z"
      />
      <path
        fill="url(#rose-glass)"
        stroke="#ffffffc4"
        strokeWidth="2"
        d="M1510 25C1200 25 1238 431 827 432 S300 225 -45 355 V750H1510Z"
      />
      <path
        fill="url(#pearl)"
        stroke="#ffffffac"
        strokeWidth="2"
        d="M-60 449 C245 99 365 506 726 502 S1202 301 1500 400 V720H-60Z"
      />
      <path
        fill="url(#pearl)"
        d="M-55 334 Q240 575 684 530 T1505 210 V720H-55Z"
      />
    </svg>
  );
}

function Showcase() {
  const root = useRef<HTMLDivElement>(null);
  const replay = useRef<gsap.core.Timeline | null>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
        replay.current = timeline;
        timeline
          .from(
            ".folio",
            { yPercent: 18, scale: 0.82, autoAlpha: 0, duration: 0.72 },
            0,
          )
          .from(
            ".folder-face",
            {
              "--fold": "7deg",
              "--lift": "-20%",
              duration: 0.72,
              ease: "power3.inOut",
            },
            0.22,
          )
          .from(
            ".leaf",
            {
              yPercent: (i) => [58, 73, 83, 70, 59][i],
              xPercent: (i) => [95, 54, 0, -59, -126][i],
              scale: 0.72,
              rotation: 0,
              opacity: 0,
              stagger: { amount: 0.32, from: "center" },
              duration: 0.92,
              ease: "back.out(1.36)",
            },
            0.44,
          )
          .from(
            ".orbit-link",
            { scale: 0.78, opacity: 0, y: 26, stagger: 0.085, duration: 0.55 },
            0.87,
          )
          .from(
            ".folder-shine",
            { xPercent: -180, duration: 1.1, ease: "power2.inOut" },
            0.66,
          )
          // Return individual transforms to CSS for hover and keyboard focus.
          .set(".leaf, .orbit-link", {
            clearProps: "translate,rotate,scale,transform",
          });
        return () => {
          replay.current = null;
        };
      },
      root,
    );
    return () => media.revert();
  }, []);
  return (
    <div className="showcase" ref={root}>
      <Folder />
      <div className="orbit" role="group" aria-label="Quick tools">
        {shortcuts.map((id) => {
          const { Icon, label, color } = spec(id);
          return (
            <a
              key={id}
              className="orbit-link"
              data-shortcut={id}
              href={toolPath(id)}
            >
              <span className={color}>
                <Icon />
              </span>
              {id === "aConvert" ? "Convert audio" : label}
              <ArrowUpRight />
            </a>
          );
        })}
      </div>
      <button
        type="button"
        className="replay-art"
        aria-label="Replay folder animation"
        onClick={() => replay.current?.restart()}
      >
        <RotateCcw size={17} />
      </button>
    </div>
  );
}

function Folder() {
  return (
    <div className="folio" aria-hidden="true">
      <div className="folder-back" />
      <div className="papers">
        <div className="leaf ledger">
          <div />
          <strong>X</strong>
        </div>
        <div className="leaf sheet">
          <b>PDF</b>
          <i />
          <i />
          <i />
        </div>
        <div className="leaf polaroid">
          <svg viewBox="0 0 300 222">
            <defs>
              <linearGradient id="sky" x2="0" y2="1">
                <stop stopColor="#5786fc" />
                <stop offset=".42" stopColor="#ffb7ce" />
                <stop offset=".6" stopColor="#ffe6ad" />
              </linearGradient>
              <linearGradient id="ridge" x2=".4" y2="1">
                <stop stopColor="#9488e9" />
                <stop offset="1" stopColor="#343a8a" />
              </linearGradient>
            </defs>
            <path fill="url(#sky)" d="M0 0h300v222H0z" />
            <circle cx="186" cy="79" r="26" fill="#fff6cd" />
            <path
              d="M0 88 17 77 45 96 80 63 103 85 130 67 149 86 167 78 201 102 231 69 248 84 300 40V222H0Z"
              fill="#da95bc"
            />
            <path
              fill="url(#ridge)"
              d="M0 54 38 83 69 47 83 61 90 54 140 102 151 98 180 120 221 86 251 91 300 51V222H0Z"
            />
            <path
              fill="#ffe3eb"
              d="m38 83 31-36 14 14 7-7 34 32-33-19-6 7-18-14-5 12-4-2Z"
            />
            <path
              fill="#4958af"
              d="M0 77 45 103 65 97 127 140 184 130 225 105 244 108 300 67V222H0Z"
            />
            <path
              fill="#242464"
              d="M0 105 76 126 145 161 210 131 243 128 300 85V222H0Z"
            />
          </svg>
        </div>
        <div className="leaf movie">
          <Play fill="white" strokeWidth={0} />
        </div>
        <div className="leaf song">
          <Music2 fill="white" strokeWidth={1.8} />
        </div>
      </div>
      <div className="folder-face">
        <i className="folder-shine" />
        <img src="./omniverto.svg" alt="" />
      </div>
    </div>
  );
}
const popular = "compress merge remove resize trim convert qr zip"
  .split(" ")
  .map(spec);
const newTools =
  "versions screenshot mockup beautify mosaic pdfKeyword silence zipExplorer folderTree fileSizes"
    .split(" ")
    .map(spec);
const toolIds = catalog.map(({ id }) => id);
function directorySearchPath(query: string) {
  const value = query.trim();
  return value ? "tools/?q=" + encodeURIComponent(value) : "tools/";
}
function resultPath(tool: DirectoryTool, query: string) {
  return tool.preset
    ? directorySearchPath(query) + "&open=1"
    : toolPath(tool.id);
}

function ToolSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const matches = query.trim() ? searchTools(toolIds, query) : [];
  const visible = open && !!query.trim();
  return (
    <form
      className="hero-tool-search"
      role="search"
      aria-label="Find an Omniverto tool"
      action="tools/"
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && visible) {
          event.preventDefault();
          input.current?.focus();
          setOpen(false);
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        location.assign(
          matches.length === 1
            ? resultPath(matches[0], query)
            : directorySearchPath(query),
        );
      }}
    >
      <div className="lookup">
        <Search size={22} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          name="q"
          autoComplete="off"
          maxLength={200}
          placeholder="Find a tool"
          aria-label="Find a tool"
          aria-controls="hero-tool-results"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
        />
        {query && (
          <button
            type="button"
            className="clear-tool-search"
            aria-label="Clear tool search"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <X size={17} aria-hidden="true" />
          </button>
        )}
        <button type="submit" aria-label="Search tools">
          <ArrowRight size={20} />
        </button>
      </div>
      <div
        id="hero-tool-results"
        className="hero-tool-results"
        hidden={!visible}
      >
        {matches.length > 0 && (
          <span className="tool-search-status" role="status">
            {matches.length} matching {matches.length === 1 ? "tool" : "tools"}
          </span>
        )}
        {matches.slice(0, 5).map((tool) => (
          <a href={resultPath(tool, query)} key={tool.id}>
            <tool.Icon className={tool.color} size={20} aria-hidden="true" />
            <span>{tool.label}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ))}
        {!matches.length && (
          <p role="status">No matching tools. Try a file type or action.</p>
        )}
        {(matches.length > 5 || !matches.length) && (
          <a
            className="hero-search-more"
            href={matches.length ? directorySearchPath(query) : "tools/"}
          >
            {matches.length
              ? `See all ${matches.length} matching tools`
              : "Browse all tools"}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        )}
      </div>
    </form>
  );
}
const examples = [
  {
    prompt: "Resize to 800px then export as JPG and WebP and zip",
    steps: ["resize", "versions", "zip"],
  },
  {
    prompt: "Mute video then trim video",
    steps: ["vMute", "trim"],
  },
  {
    prompt: "Merge PDFs and compress to 1 MB",
    steps: ["merge", "pdfCompress"],
  },
  {
    prompt: "Rotate image 90 degrees and convert to PNG",
    steps: ["rotate", "convert"],
  },
];
function SuitesPreview() {
  const [active, select] = useState<Theme>("developer");
  const suite = themes[active];
  return (
    <section id="suites" className="wrap duo">
      <div
        className="suite-preview"
        style={{
          background: "linear-gradient(140deg," + suite.color + ", #f7f8ff)",
        }}
      >
        <div className="suite-options">
          {keys.map((key) => {
            const { name, Icon } = themes[key];
            return (
              <button
                key={key}
                aria-pressed={key === active}
                onClick={() => select(key)}
              >
                <Icon size={18} />
                {name}
              </button>
            );
          })}
        </div>
        <div className="suite-sample" key={active} aria-live="polite">
          <strong>{suite.name}</strong>
          <p>{suite.description}</p>
          {suite.defaults
            .split(" ")
            .slice(0, 3)
            .map(spec)
            .map(({ id, Icon, label }) => (
              <a key={id} href={toolPath(id)}>
                <Icon size={20} color={suite.focus} />
                {label}
                <ArrowUpRight size={17} />
              </a>
            ))}
        </div>
      </div>
      <div>
        <strong className="eyebrow">Professional suites</strong>
        <h2>Keep your tools within reach.</h2>
        <p>
          Choose one of six suites or build your own. Pin and reorder
          favourites, mix tools across suites and switch whenever you like.
        </p>
        <p>
          Drop in a file to see compatible tools. Quick suggestions learn from
          your recent work, so you can repeat an edit and download in one go.
        </p>
        <a className="more" href="?workspace=suites">
          Choose a suite <ArrowRight />
        </a>
      </div>
    </section>
  );
}
function UploadExample() {
  const [fitted, fit] = useState(true);
  return (
    <div
      className="upload-art"
      role="group"
      aria-label="Example application photo"
    >
      <div className="mock-form">
        <strong>Application photo</strong>
        <small>Requires JPG · 200 × 230 px · 20–50 KB</small>
        <div className="portrait" data-fitted={fitted}>
          <svg viewBox="0 0 300 200" aria-hidden="true">
            <path d="M0 0h300v200H0z" fill="#b5d9fd" />
            <circle cx="235" cy="25" r="86" fill="#d3e9ff" />
            <path d="M95 200q3-54 55-54t55 54" fill="#5347bc" />
            <path d="M136 116h28v35q-14 20-28 0" fill="#b07051" />
            <rect
              x="116"
              y="52"
              width="68"
              height="84"
              rx="34"
              fill="#e59f71"
            />
            <path
              d="M116 97q-20-48 15-51c11-20 47-14 49 2q23 2 4 49l-6-27q-32 14-55 1Z"
              fill="#302446"
            />
            <g fill="#302446">
              <circle cx="136" cy="95" r="3" />
              <circle cx="164" cy="95" r="3" />
            </g>
            <path
              d="M142 113q8 6 16 0"
              stroke="#632e36"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <output>
          {fitted ? (
            <>
              <Check size={18} /> JPG · 200 × 230 px · 42 KB
            </>
          ) : (
            "PNG · 1200 × 800 px · 1.2 MB"
          )}
        </output>
        <div className="comparison-buttons">
          <button aria-pressed={!fitted} onClick={() => fit(false)}>
            Before
          </button>
          <button aria-pressed={fitted} onClick={() => fit(true)}>
            After
          </button>
        </div>
      </div>
    </div>
  );
}

function ExtensionPreview() {
  const [query, setQuery] = useState("");
  const showSmart = "smart upload".includes(query.trim().toLowerCase());
  const results = browserTools.filter(([, name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section id="chrome">
      <div className="wrap duo">
        <div>
          <strong className="eyebrow">Verto for Chrome</strong>
          <h2>
            One shortcut.
            <br />
            Tools on demand.
          </h2>
          <p>
            Press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd> on a webpage
            to open Verto, our Spotlight-style launcher. Find a tool or describe
            several edits without leaving your tab to search.
          </p>
          <p>
            Pin shortcuts, right-click images and send captures or recordings
            straight to Omniverto.
          </p>
          <a className="more" href="?workspace=extension">
            Get the Chrome extension <ArrowRight />
          </a>
        </div>
        <div className="launcher">
          <label>
            <Search />
            <input
              type="search"
              aria-label="Search extension tools"
              value={query}
              placeholder={"Search " + browserTools.length + " Chrome tools"}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div
            className="browser-list"
            tabIndex={0}
            aria-label="Chrome tools"
            role="region"
            key={query.trim()}
          >
            {showSmart && (
              <a href="#smart-upload">
                <FileUp size={20} />
                Smart Upload <ArrowRight size={18} />
              </a>
            )}
            {browserGroups.map((group, i) => {
              const items = results.filter((t) => t[3] === i);
              return (
                items.length > 0 && (
                  <div key={group}>
                    <small>{group}</small>
                    {items.map(([id, name, Icon]) => (
                      <div key={id}>
                        <Icon size={20} />
                        {name}
                      </div>
                    ))}
                  </div>
                )
              );
            })}
            {!showSmart && !results.length && (
              <p role="status">Try “font”, “QR” or “screenshot”.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Welcome() {
  const [menu, toggle] = useState(false);
  const [index, pick] = useState(0);
  const example = examples[index];
  const [latest, showLatest] = useState(true);
  return (
    <>
      <header
        className="welcome-nav"
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu) {
            toggle(false);
            e.currentTarget
              .querySelector<HTMLButtonElement>(".mobile-menu")
              ?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
        }}
      >
        <nav aria-label="Main">
          <a className="word" href="?welcome">
            <img src="./omniverto.svg" alt="" />
            <span>
              omni<mark>verto</mark>
            </span>
          </a>
          <button
            className="mobile-menu"
            aria-expanded={menu}
            aria-controls="sections"
            aria-label="Sections"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div id="sections" data-open={menu} onClick={() => toggle(false)}>
            <a href="#tools">Tools</a>
            <a href="#verto">Verto</a>
            <a href="#smart-upload">Smart Upload</a>
            <a href="#suites">Suites</a>
            <a href="#chrome">Chrome extension</a>
          </div>
          <a className="action dark" href="?workspace">
            Open app <ArrowUpRight />
          </a>
        </nav>
      </header>
      <main>
        <section className="hero">
          <LightWaves />
          <a
            className="open-source"
            href={repository}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CodeXml size={18} /> Open source <span>·</span> MIT license{" "}
            <ArrowUpRight size={15} />
          </a>
          <h1>
            One request.
            <br />
            <mark>Every step.</mark>
          </h1>
          <p>
            Verto turns one request into steps you can edit. <br />
            Explore <a href="#tools">{catalog.length} tools</a>, open{" "}
            <a href="#chrome">Verto in Chrome</a> or fit files to forms with{" "}
            <a href="#smart-upload">Smart Upload</a>.
          </p>
          <div className="actions">
            <a className="action yellow" href="?workspace">
              Open Omniverto <ArrowRight />
            </a>
            <a href="tools/">
              Browse tools <ArrowRight />
            </a>
          </div>
          <ToolSearch />
          <Showcase />
        </section>
        <section id="verto">
          <h2 className="difference">What sets Omniverto apart</h2>
          <div className="feature-links">
            <a href="#verto">Verto</a>
            <a href="#smart-upload">Smart Upload</a>
            <a href="#chrome">Quick launcher</a>
            <a href="#suites">Professional suites</a>
          </div>
          <div className="wrap duo">
            <div>
              <h2>
                Ask <mark>Verto.</mark>
              </h2>
              <p>
                Make several versions of the same file in one go. Change one
                output, reorder the steps or bookmark the whole plan for next
                time.
              </p>
              <div className="examples">
                {examples.map(({ prompt }, i) => (
                  <button
                    key={i}
                    aria-pressed={i === index}
                    onClick={() => pick(i)}
                  >
                    {prompt}
                    <ArrowRight />
                  </button>
                ))}
              </div>
            </div>
            <div className="plan">
              <strong>Your steps</strong>
              <ol key={index}>
                {example.steps.map((id, i) => {
                  const { Icon, label, color } = spec(id);
                  return (
                    <li key={id}>
                      <Icon className={color} />
                      {id === "versions" ? "Create JPG and WebP copies" : label}
                      <span>{i + 1}</span>
                    </li>
                  );
                })}
              </ol>
              <a
                className="action dark"
                href={"?workspace=prompt#" + encodeURIComponent(example.prompt)}
              >
                Try this request <ArrowUpRight />
              </a>
            </div>
          </div>
        </section>
        <section id="smart-upload" className="wrap duo">
          <UploadExample />
          <div>
            <strong className="eyebrow">Smart Upload for Chrome</strong>
            <h2>
              Get the file right.
              <br />
              Right on the form.
            </h2>
            <p>
              Smart Upload detects format, size and dimension limits on
              supported forms. Slide between the original and the result, adjust
              the fit and attach it yourself. You control when to submit.
            </p>
            <a className="more" href="./smart-upload-demo.html">
              Try the practice form <ArrowRight />
            </a>
          </div>
        </section>
        <ExtensionPreview />
        <SuitesPreview />
        <section id="tools" className="wrap">
          <h2>
            All your file tools <mark>in one place.</mark>
          </h2>
          <p>
            Compare edits side by side, undo changes and check export sizes.
            Name your files, copy a result or download everything as a ZIP.
          </p>
          <div
            className="welcome-switch"
            role="group"
            aria-label="Featured tools"
          >
            <button aria-pressed={latest} onClick={() => showLatest(true)}>
              New &amp; updated
            </button>
            <button aria-pressed={!latest} onClick={() => showLatest(false)}>
              Popular
            </button>
          </div>
          <div className="matches">
            {(latest ? newTools : popular).map(({ id, label, Icon, color }) => (
              <a key={id} href={toolPath(id)}>
                <Icon className={color} />
                {label}
                <ArrowUpRight />
              </a>
            ))}
          </div>
          {latest && (
            <p className="editor-tip">
              Use <a href={toolPath("screenshot")}>Screenshot maker</a> to mark
              up a screen with arrows, numbered steps and highlights. Cover
              private details with solid redaction.
            </p>
          )}
          <a className="more" href="tools/">
            Browse all {catalog.length} tools <ArrowRight />
          </a>
        </section>

        <section className="privacy">
          <div className="wrap">
            <h2>Your files stay on your device.</h2>
            <p>
              No account needed. Process files in your browser, revisit results
              in Recents during your session and keep bookmarks locally. On
              supported browsers, you can enable on-device AI for Verto or stick
              with quick commands.
            </p>
            <a className="action yellow" href="?workspace">
              Open Omniverto <ArrowRight />
            </a>
          </div>
        </section>
      </main>
      <footer>
        <a href={repository} target="_blank" rel="noopener noreferrer">
          Source on GitHub <ArrowUpRight />
        </a>
        <SupportLink />
        <a href="?workspace">
          Open app <ArrowUpRight />
        </a>
      </footer>
    </>
  );
}
document.title = pageTitle("All your file tools in one place");
createRoot(document.getElementById("root")!).render(<Welcome />);
