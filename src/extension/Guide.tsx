import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  Folder,
  MousePointer2,
  Pin,
  Puzzle,
  RotateCcw,
  Settings,
  Pipette,
  Camera,
  Pause,
  Play,
} from "lucide-react";
import "./guide.css";

const address = "chrome://extensions";
const chapters = [
  {
    name: "Install",
    steps: [
      [
        "Download the ZIP",
        "Use Download ZIP on this page. Save omniverto-chrome.zip to your computer. You’ll need desktop Chrome and permission to enable Developer mode.",
      ],
      [
        "Extract the folder",
        "On Windows, right-click the ZIP and choose Extract All. On macOS, double-click it. On Linux, choose Extract Here. Move the folder somewhere permanent.",
      ],
      [
        "Open Extensions",
        "Open a new Chrome tab. Paste chrome://extensions into the address bar and press Enter. Keep this guide open in your original tab.",
      ],
      [
        "Turn on Developer mode",
        "Use the switch in the top-right corner of Extensions. If it’s disabled by your organisation, ask your administrator.",
      ],
      [
        "Load unpacked",
        "Click Load unpacked. Choose the extracted folder containing manifest.json, then click Select Folder or Open. Chrome reads the folder locally.",
      ],
      [
        "Open Omniverto",
        "Visit a regular webpage. Click Chrome’s puzzle icon, then pin Omniverto. Click its toolbar icon to open the side panel. Keep the extracted folder in place.",
      ],
    ],
  },
  {
    name: "Customise tools",
    steps: [
      [
        "Choose a suite",
        "Use the suite menu below the logo. Each suite remembers its own visible tools and Quick access order. Click Edit or the settings gear.",
      ],
      [
        "Pin a tool",
        "In Settings, find a tool under Visible tools. Click its pin to add it to Quick access. Click again to unpin it.",
      ],
      [
        "Hide or show tools",
        "Click the eye beside a tool to hide it and remove its pin. Click the crossed-out eye to bring it back. Reset this suite’s tools restores the defaults.",
      ],
      [
        "Reorder quick access",
        "Use the arrows beside pinned tools to move them up or down. The first three slots have keyboard shortcuts. Changes save automatically. Use Back to see your layout.",
      ],
      [
        "Enable right-click tools",
        "In Settings, turn on Right-click tools and approve Chrome’s prompt if asked. Right-click an image, selected text or the page to see the available actions.",
      ],
    ],
  },
  {
    name: "Permissions",
    steps: [
      [
        "Give access to a page",
        "Open a regular website. Click Chrome’s puzzle icon, then Omniverto. This grants temporary access to that tab. Repeat on a new site. Chrome settings and store pages are protected.",
      ],
      [
        "Record a tab",
        "Open Omniverto from the toolbar on the tab you want to record. Choose Tab audio recorder or GIF recorder. Press Start recording and approve the tab capture request if Chrome asks.",
      ],
      [
        "Use the microphone",
        "Select Microphone recorder and press Start recording. Choose Allow in Chrome’s microphone prompt. If blocked, review the microphone settings in Chrome and your operating system.",
      ],
      [
        "Enable right-click actions",
        "Click Settings, then Right-click tools under Browser integration. Approve Chrome’s request if prompted. You can turn the option off in the same place.",
      ],
      [
        "Paste from the clipboard",
        "Choose Clipboard formatter, then Paste from clipboard. Allow clipboard access if prompted, or paste directly into the text field instead.",
      ],
    ],
  },
];
function Demo({ index }: { index: number }) {
  const logo = <img src="./omniverto.svg" alt="" />;
  const addressBar =
    index === 2
      ? "New tab"
      : index === 3 || index === 4
        ? address
        : "Omniverto";
  const mock = (
    <div className="guide-browser">
      <div className="guide-toolbar">
        <i />
        <i />
        <i />
        <b data-hit={index === 2 ? "yes" : undefined}>
          {addressBar}
          {index === 2 && <span data-reveal>{address}</span>}
        </b>
        {index === 5 && <span data-reveal>{logo}</span>}
        {index === 11 ? (
          <b className="guide-puzzle" data-hit="yes">
            <Puzzle />
          </b>
        ) : (
          <Puzzle />
        )}
      </div>
      <div className="guide-page">
        {index === 11 && (
          <>
            <strong>Extensions</strong>
            <div className="guide-row" data-reveal data-hit="yes">
              {logo}Omniverto <Pin />
            </div>
          </>
        )}
        {index >= 12 && (
          <>
            <strong>
              {
                [
                  "Tab capture",
                  "Microphone",
                  "Browser integration",
                  "Clipboard",
                ][index - 12]
              }
            </strong>
            <b data-hit="yes" className="guide-chip">
              {index === 14
                ? "Right-click tools"
                : index === 15
                  ? "Paste from clipboard"
                  : "Start recording"}
            </b>
            <div data-reveal className="guide-row">
              {logo}Chrome permission <b data-hit="yes">Allow</b>
            </div>
          </>
        )}
        {index === 0 && (
          <>
            <strong>{logo} Omniverto</strong>
            <b className="guide-chip" data-hit="yes">
              <Download />
              Download ZIP
            </b>
            <div data-reveal className="guide-row">
              <FileArchive />
              omniverto-chrome.zip
              <Check />
            </div>
          </>
        )}
        {index === 1 && (
          <>
            <strong>Downloads</strong>
            <div className="guide-row" data-hit="yes">
              <FileArchive />
              omniverto-chrome.zip
            </div>
            <div data-reveal className="guide-row">
              <Folder />
              omniverto-chrome
              <Check />
            </div>
          </>
        )}
        {index === 2 && (
          <>
            <Puzzle />
            <strong data-reveal>Extensions</strong>
          </>
        )}
        {(index === 3 || index === 4) && (
          <>
            <div className="guide-row">
              <strong>Extensions</strong>Developer mode{" "}
              <i
                className="guide-switch"
                data-hit={index === 3 ? "yes" : undefined}
                data-on={index === 4}
              >
                <i data-reveal={index === 3 ? "" : undefined} />
              </i>
            </div>
            <b
              className="guide-chip"
              data-hit={index === 4 ? "yes" : undefined}
              data-reveal={index === 3 ? "" : undefined}
            >
              Load unpacked
            </b>
            {index === 4 && (
              <div data-reveal className="guide-row">
                <Folder />
                omniverto-chrome
                <b className="guide-blue" data-hit="yes">
                  Open
                </b>
              </div>
            )}
          </>
        )}
        {index === 5 && (
          <>
            <strong>Extensions</strong>
            <div className="guide-row">
              {logo}Omniverto{" "}
              <b data-hit="yes">
                <Pin />
              </b>
            </div>
            <div data-reveal>Click the toolbar icon to open</div>
          </>
        )}
        {index === 6 && (
          <>
            <div className="guide-row">
              {logo}
              <strong>Omniverto</strong>
              <Settings />
            </div>
            <b className="guide-chip" data-hit="yes">
              General ⌄
            </b>
            <div data-reveal className="guide-row">
              Quick access<b data-hit="yes">Edit</b>
            </div>
          </>
        )}
        {(index === 7 || index === 8) && (
          <>
            <strong>Visible tools</strong>
            <div className="guide-row">
              <Camera />
              Full-page screenshot
              <Pin />
              <Eye />
            </div>
            <div className="guide-row">
              <Pipette />
              Colour picker
              <b data-hit={index === 7 ? "yes" : undefined}>
                <Pin />
              </b>
              <b data-hit={index === 8 ? "yes" : undefined}>
                <Eye />
                {index === 8 && (
                  <span data-reveal>
                    <EyeOff />
                  </span>
                )}
              </b>
            </div>
          </>
        )}
        {index === 9 && (
          <>
            <strong>Quick access</strong>
            <div className="guide-row" data-swap="1">
              <Camera />
              Full-page screenshot
              <ArrowDown />
            </div>
            <div className="guide-row" data-swap="-1">
              <Pipette />
              Colour picker
              <b data-hit="yes">
                <ArrowUp />
              </b>
            </div>
          </>
        )}
        {index === 10 && (
          <>
            <strong>Browser integration</strong>
            <b data-hit="yes" className="guide-chip">
              Right-click tools
            </b>
            <div data-reveal className="guide-row">
              {logo}Edit image in Omniverto
              <Check />
            </div>
          </>
        )}
      </div>
    </div>
  );
  return mock;
}
function Walkthrough({ index }: { index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [state, setState] = useState<"play" | "pause" | "done">("play");
  useLayoutEffect(() => {
    const el = ref.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let ctx: gsap.Context | undefined;
    const setup = () => {
      ctx?.revert();
      ctx = gsap.context(() => {
        const cursor = el.querySelector(".guide-pointer")!;
        const ring = el.querySelector(".guide-ring")!;
        const origin = el.getBoundingClientRect();
        const t = gsap.timeline({
          paused: true,
          defaults: { ease: "power2.inOut" },
          onComplete: () => setState("done"),
        });
        timeline.current = t;
        t.set(cursor, { x: origin.width * 0.18, y: origin.height * 0.78 });
        const reveal = el.querySelectorAll("[data-reveal]");
        const targets = el.querySelectorAll<HTMLElement>('[data-hit="yes"]');
        if (reveal.length) t.set(reveal, { autoAlpha: 0 }, 0);
        targets.forEach((target, i) => {
          const rect = target.getBoundingClientRect();
          const x = rect.left - origin.left + rect.width * 0.56,
            y = rect.top - origin.top + rect.height * 0.56;
          t.to(cursor, { x, y, duration: 1.05 }, "+=0.28")
            .to(cursor, { scale: 0.76, duration: 0.13, repeat: 1, yoyo: true })
            .fromTo(
              ring,
              { x, y, opacity: 1, scale: 0.2 },
              { opacity: 0, scale: 1.6, duration: 0.56, ease: "power2.out" },
              "<",
            )
            .to(
              target,
              { backgroundColor: "var(--accent)", duration: 0.2 },
              "<",
            );
          if (!i && reveal.length)
            t.to(reveal, { autoAlpha: 1, duration: 0.32 }, "<");
        });
        if (index === 9) {
          const rows = el.querySelectorAll<HTMLElement>("[data-swap]");
          const distance = rows[1].offsetTop - rows[0].offsetTop;
          t.to(rows, {
            y: (i: number) => (i ? -distance : distance),
            duration: 0.56,
          });
        }
        if (media.matches) {
          t.progress(1);
          setState("done");
        } else {
          t.play();
          setState("play");
        }
      }, el);
    };
    const observer = new ResizeObserver(setup);
    observer.observe(el);
    media.addEventListener("change", setup);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", setup);
      ctx?.revert();
    };
  }, [index]);
  return (
    <div className="guide-stage" ref={ref}>
      <div aria-hidden="true">
        <Demo index={index} />
        <div className="guide-ring" />
        <MousePointer2
          className="guide-pointer"
          fill="#171821"
          stroke="white"
        />
      </div>
      <button
        className="guide-player"
        aria-label={
          state === "play"
            ? "Pause animation"
            : state === "done"
              ? "Replay animation"
              : "Resume animation"
        }
        onClick={() => {
          const t = timeline.current;
          if (!t) return;
          if (state === "play") {
            t.pause();
            setState("pause");
          } else {
            if (state === "done") t.restart();
            else t.play();
            setState("play");
          }
        }}
      >
        {state === "play" ? (
          <Pause />
        ) : state === "done" ? (
          <RotateCcw />
        ) : (
          <Play />
        )}
      </button>
    </div>
  );
}
export function PermissionHelp({
  tool,
  expanded = false,
}: {
  tool: string;
  expanded?: boolean;
}) {
  const first =
    tool === "mic"
      ? 2
      : tool === "settings"
        ? 3
        : tool === "format"
          ? 4
          : tool === "audio" || tool === "gif"
            ? 1
            : 0;
  const [step, setStep] = useState(first);
  const [visible, show] = useState(expanded);
  const [title, description] = chapters[2].steps[step];
  return (
    <section className="access-help">
      <button aria-expanded={visible} onClick={() => show(!visible)}>
        <Puzzle /> {visible ? "Hide access guide" : "How to allow access"}
      </button>
      {visible && (
        <>
          <Walkthrough index={11 + step} key={step} />
          <h3>{title}</h3>
          <p>{description}</p>
          <div className="row">
            <button
              aria-label="Previous permission"
              onClick={() => setStep((step + 4) % 5)}
            >
              <ArrowLeft />
            </button>
            <small>{step + 1} of 5</small>
            <button
              aria-label="Next permission"
              onClick={() => setStep((step + 1) % 5)}
            >
              <ArrowRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function ExtensionGuide() {
  const installed = location.protocol === "chrome-extension:";
  const [chapter, change] = useState(installed ? 1 : 0);
  const [step, go] = useState(0);
  const [copied, copy] = useState(false);
  const { steps } = chapters[chapter];
  const [title, description] = steps[step];
  const index = chapters
    .slice(0, chapter)
    .reduce((sum, c) => sum + c.steps.length, step);
  function switchTo(n: number) {
    change(n);
    go(0);
  }
  return (
    <div className="guide-content">
      <div className="guide-nav">
        <div>
          {chapters.map(({ name }, i) => (
            <button
              key={name}
              aria-pressed={chapter === i}
              onClick={() => switchTo(i)}
            >
              {name}
            </button>
          ))}
        </div>
        {!installed && (
          <a
            className="primary"
            download="omniverto-chrome.zip"
            href="./omniverto-chrome.zip"
          >
            <Download size={17} />
            Download ZIP
          </a>
        )}
      </div>
      <div className="guide-body">
        <Walkthrough key={index} index={index} />
        <div className="guide-copy" aria-live="polite">
          <small>
            Step {step + 1} of {steps.length}
          </small>
          <h3>{title}</h3>
          <p>{description}</p>
          {index === 2 && (
            <button
              className="glass"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(address);
                  copy(true);
                } catch {
                  window.prompt("Copy this address", address);
                }
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy address"}
            </button>
          )}
        </div>
      </div>
      <div className="guide-bottom">
        <button disabled={!step} onClick={() => go(step - 1)}>
          <ArrowLeft size={16} />
          Back
        </button>
        <div>
          {steps.map(([name], i) => (
            <button
              key={name}
              aria-label={name}
              aria-current={i === step ? "step" : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        {step < steps.length - 1 ? (
          <button className="guide-next" onClick={() => go(step + 1)}>
            Next
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            className="guide-next"
            onClick={() => switchTo((chapter + 1) % chapters.length)}
          >
            {["Customise", "Permissions", "Install"][chapter]}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
