import { editOutputs } from "./extras/versions";
import { rename as exportName, ResultActions } from "./extras/Export";
import {
  isPdfExport,
  inspectPdfBatch,
  pdfExportPlan,
  pdfPlanState,
  usePdfBatch,
  verifyPdfExport,
} from "./quick-pdf";
import { studioDownloadLabel } from "./studio-download";
import {
  isQuickImage,
  quickImageAction,
  quickImageNotes,
  quickHomeNotes,
  quickImageIssue,
  quickImageAdjustment,
  checkQuickImageInputs,
  verifyQuickImage,
  imageFormatLabel,
  type QuickAdjustment,
} from "./quick-image";
import {
  initialPreset,
  initialTool,
  startsInDirectory,
  useToolNavigation,
} from "./tool-navigation";
import { toolPath } from "./tool-routes";
import { withChoices } from "./step-choices";
import { Comparison, LivePreview } from "./Comparison";
import { MediaControls } from "./MediaControls";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  FileArchive,
  Image as ImageIcon,
  FileText,
  Film,
  Music,
  ImagePlay,
  Files,
  FolderOpen,
  House,
  LayoutGrid,
  Clock3,
  Puzzle,
  Settings,
  SlidersHorizontal,
  Plus,
  ArrowUp,
  LoaderCircle,
  ArrowDown,
  Upload,
  ArrowRight,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Check,
  LockKeyhole,
  Sparkles,
  Search,
  Trash2,
  Bookmark,
  RotateCcw,
} from "lucide-react";
import {
  catalog,
  spec,
  step,
  searchTools,
  type DirectoryTool,
  type Step,
} from "./tools";
import {
  plan,
  clarify,
  checkModel,
  canPlan,
  modelMessages,
  type ModelStatus,
  type Clarification,
} from "./agent";
import {
  conflict,
  directEdit,
  fileKind,
  integrate,
  recovery,
  outputKind,
  summary,
} from "./workflow";
import { remotePlan, plannerURL, checkPlanSettings } from "./remote-plan";
import {
  containsPrivateInstruction,
  UnclearIntent,
  taskClauses,
} from "./local-intent";
import { archive, run } from "./engine";
import {
  fileToolFilter,
  quickTools,
  quickPreset,
  recentOutputs,
  repeatPlans,
  reuseIssue,
  type BookmarkPlan,
  type RecentOutput,
} from "./quick-tools";
import { freshChoice, reusableStep, planName } from "./reuse";
import { RepeatPlans } from "./RepeatPlans";
import "@fontsource-variable/inter";
import "./design-system.css";
import "./style.css";
import "./paper.css";
import "./agent-workspace.css";
import "./tool-settings.css";
import {
  VisualEditor,
  InlineEditor,
  hasEditor,
  reviewReason,
  type Editing,
} from "./visual-editor";
import { generates, optional } from "./suite-catalog";
import { Picker, ToolPicker, TextInput, Toggle } from "./Controls";
import "./controls.css";
import { ToolStudio } from "./ToolStudio";
import { AgentWorkspace, type RequestOrigin } from "./AgentWorkspace";
import { PaperArt } from "./PaperArt";
import { ArrowUpRight } from "lucide-react";
import { groups } from "./directory";
import { Composer } from "./composer";
import { SettingsPage, Recents, PaperFolder } from "./library";
import { usePreference, useStartPage } from "./preferences";
import {
  settleEase,
  reduceMotion,
  useGridMotion,
  useMenuIndicator,
} from "./motion";
import {
  CaseSensitive,
  Database,
  CodeXml,
  Palette as DesignIcon,
  Calculator as MathIcon,
} from "lucide-react";
const categoryIcons: Record<string, typeof ImageIcon> = {
  Images: ImageIcon,
  Text: CaseSensitive,
  Data: Database,
  Developer: CodeXml,
  Design: DesignIcon,
  Calculators: MathIcon,
  PDFs: FileText,
  Videos: Film,
  Audio: Music,
  GIFs: ImagePlay,
  Documents: Files,
  "Files and utilities": FolderOpen,
};
const size = (b: number) =>
  b >= 1e6 ? (b / 1e6).toFixed(2) + " MB" : (b / 1000).toFixed(1) + " KB";
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Result({ f, onName }: { f: File; onName?: (file: File) => void }) {
  const original = useRef(f);
  const media = useRef<HTMLMediaElement | null>(null);
  const video = f.type.startsWith("video/");
  const zipped = /\.zip$/i.test(f.name);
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
      {/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(f.type) && (
        <img src={url} alt={"Preview of " + f.name} />
      )}
      {f.type === "application/pdf" && (
        <a href={url} target="_blank" rel="noreferrer">
          Preview PDF
        </a>
      )}
      {url && (video || f.type.startsWith("audio/")) && (
        <div key={url} className="media-player">
          {video ? (
            <video
              ref={(el) => {
                media.current = el;
              }}
              src={url}
              playsInline
            />
          ) : (
            <audio
              ref={(el) => {
                media.current = el;
              }}
              src={url}
            />
          )}
          <MediaControls media={media} video={video} />
        </div>
      )}
      {text && <pre>{text}</pre>}
      {!zipped &&
        !/^(image\/(png|jpeg|gif|webp|svg\+xml)|video\/|audio\/|text\/|application\/(pdf|json))/.test(
          f.type,
        ) && (
          <p>
            File preview · {f.name.split(".").pop()?.toUpperCase()} ·{" "}
            {size(f.size)}. Download to inspect the contents.
          </p>
        )}
      {onName && (
        <ResultActions
          file={f}
          onName={(name) => onName(exportName(original.current, name))}
        />
      )}
      <a className="line" href={url} download={f.name}>
        {zipped && <FileArchive size={22} aria-hidden="true" />}
        <span>
          {f.name}
          <small>{size(f.size)}</small>
        </span>
        <strong className="save-file">
          <Download size={17} /> Download
        </strong>
      </a>
    </div>
  );
}
function ResultComparison({
  files,
  outputs,
}: {
  files: File[];
  outputs: File[];
}) {
  const [index, select] = useState(0);
  const [before, compare] = useState(0);
  const oneToOne = files.length === outputs.length;
  const [open, toggle] = useState(false);
  return (
    <details
      className="result-comparison"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Compare before and after</summary>
      {outputs.length > 1 && (
        <Picker
          label="Result to compare"
          value={String(index)}
          onSelect={(v) => select(+v)}
          options={outputs.map((f, i) => ({ value: String(i), label: f.name }))}
        />
      )}
      {!oneToOne && files.length > 1 && (
        <Picker
          label="Original to compare"
          value={String(before)}
          onSelect={(v) => compare(+v)}
          options={files.map((f, i) => ({ value: String(i), label: f.name }))}
        />
      )}
      {open && (
        <Comparison
          before={files[oneToOne ? index : before]}
          after={outputs[index]}
        />
      )}
    </details>
  );
}
function StepIcon({ id }: { id: string }) {
  const { Icon } = spec(id);
  return <Icon size={21} aria-hidden="true" />;
}
function describe({ id, p }: Step) {
  switch (id) {
    case "versions":
      return JSON.parse(p.values).length + " independent outputs";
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
    case "merge":
      return p.inputOrder === "Original"
        ? "Use attachment order"
        : "File order " + p.inputOrder;
    case "split":
      return p.pages === "all"
        ? "All pages as separate PDFs"
        : "Pages " + p.pages + " as separate PDFs";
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
function CategoryIcon({ name }: { name: string }) {
  const Icon = categoryIcons[name];
  return <Icon aria-hidden="true" size={17} />;
}
function CategoryFilters({
  home = false,
  selected,
  select,
  clear,
}: {
  home?: boolean;
  selected: string[];
  select: (category: string) => void;
  clear: () => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const el = strip.current!;
    const refresh = () => {
      // Measure against the whole row so controls disappear after widening.
      const overflow = el.scrollWidth > el.parentElement!.clientWidth + 1;
      const left = overflow && el.scrollLeft > 1;
      const right =
        overflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdges((old) =>
        old.left === left && old.right === right ? old : { left, right },
      );
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(el);
    for (const item of el.children) observer.observe(item);
    refresh();
    el.addEventListener("scroll", refresh);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", refresh);
    };
  }, [selected]);
  function move(direction: number) {
    const el = strip.current!;
    el.scrollBy({
      left: direction * el.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <div className="category-strip">
      <div
        ref={strip}
        className={home ? "home-filters" : "catalog-filters"}
        role="group"
        aria-label={
          home ? "Filter tools by category" : "Filter all tools by category"
        }
      >
        <button type="button" aria-pressed={!selected.length} onClick={clear}>
          All
        </button>
        {Object.keys(groups).map((category) => {
          const active = selected.includes(category);
          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => select(category)}
            >
              {active && !home ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <CategoryIcon name={category} />
              )}
              {category}
            </button>
          );
        })}
        {!home && selected.length > 0 && (
          <button type="button" className="clear-categories" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {(edges.left || edges.right) && (
        <div className="category-arrows">
          <button
            type="button"
            aria-label="Previous categories"
            disabled={!edges.left}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            aria-label="Next categories"
            disabled={!edges.right}
            onClick={() => move(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
function ToolCard({
  tool,
  choose,
}: {
  tool: DirectoryTool;
  choose: (id: string, preset?: Step[]) => void;
}) {
  const { id, label, color, description } = tool;
  const Card =
    tool.preset || location.protocol === "chrome-extension:" ? "button" : "a";
  return (
    <Card
      href={Card === "a" ? toolPath(id) : undefined}
      data-tool={id}
      data-grid-motion={id}
      className={"tile " + color}
      aria-label={label}
      aria-describedby={"description-" + id}
      onClick={(event: React.MouseEvent<HTMLElement>) => {
        if (
          Card === "a" &&
          (event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0)
        )
          return;
        event.preventDefault();
        choose(id, tool.preset?.());
      }}
    >
      <PaperArt tool={tool} />
      <ArrowUpRight className="open-arrow" aria-hidden="true" />
      <strong>{label}</strong>
      <small id={"description-" + id}>{description}</small>
    </Card>
  );
}
import { SupportLink } from "./SupportLink";
import { ExtensionGuide } from "./extension/Guide";
import { receiveFile } from "./extension/transfer";
import { useSuites } from "./suites";
import { SuiteMenu, SuiteButton } from "./SuiteMenu";
function App() {
  const suites = useSuites();
  const suite = suites.active;
  const [entry] = useState(() =>
    new URLSearchParams(location.search).get("workspace"),
  );
  useEffect(() => {
    if (location.protocol !== "chrome-extension:") return;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) {
      icon.type = "image/png";
      icon.href = "./omniverto-32.png";
    }
    const tool = new URLSearchParams(location.search).get("tool");
    if (
      location.protocol === "chrome-extension:" &&
      tool &&
      catalog.some((t) => t.id === tool)
    ) {
      window.history.replaceState(null, "", location.pathname);
      choose(tool);
      return;
    }
    const id = new URLSearchParams(location.search).get("transfer");
    if (!id) return;
    window.history.replaceState(null, "", location.pathname);
    receiveFile(id)
      .then((file) => {
        F([file]);
        setPanel("tools");
      })
      .catch((error) => M(error.message));
  }, []);
  const [bookmarks, setBookmarks] = useState<BookmarkPlan[]>(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("omniverto.bookmarks") || "[]",
      );
      return Array.isArray(saved)
        ? saved
            .filter(
              (item) =>
                typeof item?.name === "string" &&
                Array.isArray(item.steps) &&
                item.steps.length &&
                item.steps.every(
                  (s: Step) =>
                    catalog.some((t) => t.id === s?.id) &&
                    s.p &&
                    typeof s.p === "object",
                ),
            )
            .map((item: BookmarkPlan) => ({
              name: item.name,
              steps: item.steps.map(reusableStep),
            }))
        : [];
    } catch {
      return [];
    }
  });
  const savedKeys = useMemo(
    () => new Set(bookmarks.map(({ steps }) => JSON.stringify(steps))),
    [bookmarks],
  );
  function saveBookmark(name: string, savedSteps: Step[]) {
    const copy = savedSteps.map(reusableStep);
    if (!savedKeys.has(JSON.stringify(copy)))
      setBookmarks((current) => [...current, { name, steps: copy }]);
  }
  useEffect(() => {
    try {
      localStorage.setItem("omniverto.bookmarks", JSON.stringify(bookmarks));
    } catch {
      /* Storage may be unavailable. */
    }
  }, [bookmarks]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [files, F] = useState<File[]>([]),
    [steps, S] = useState<Step[]>(
      () => initialPreset ?? (initialTool ? [step(initialTool)] : []),
    ),
    [results, R] = useState<File[]>([]),
    [history, H] = useState<RecentOutput[]>([]);
  const startPage = useStartPage();
  const [vertoId] = useState(() =>
    location.protocol === "chrome-extension:"
      ? new URLSearchParams(location.search).get("verto")
      : null,
  );
  const [incoming, setIncoming] = useState("");
  const [panel, setPanel] = useState(
      startsInDirectory ||
        entry === "tools" ||
        (startPage.startInTools &&
          entry !== "prompt" &&
          !location.hash &&
          !vertoId)
        ? "tools"
        : "",
    ),
    [modal, setModal] = useState(entry === "extension" ? "extension" : "");
  const [quickId, setQuickId] = useState("");
  const [quickDraft, setQuickDraft] = useState<Step>();
  const [quickReceipt, setQuickReceipt] = useState<{
    inputs: File[];
    text: string;
    plan?: Step[];
  }>();
  const [quickRunning, setQuickRunning] = useState("");
  const [quickRecovery, setQuickRecovery] = useState<QuickAdjustment>();
  const bookmarked = useMemo(
    () =>
      savedKeys.size > 0 &&
      savedKeys.has(JSON.stringify(steps.map(reusableStep))),
    [savedKeys, steps],
  );
  const [problem, setProblem] = useState<Clarification | null>(null);
  const [chat, setChat] = useState<{ request?: string; reply?: string }[]>([]);
  const [outputName, setOutputName] = useState("");
  const [past, setPast] = useState<Step[][]>([]);
  const [future, setFuture] = useState<Step[][]>([]);
  const [changed, setChanged] = useState<Step[]>([]);
  const [origin, setOrigin] = useState<RequestOrigin | null>(null);
  const [workflow, setWorkflow] = useState(
    initialTool || initialPreset ? "work" : "",
  );
  const agentOpen = !!origin && !!workflow;
  const [bookmarkPopup, setBookmarkPopup] = useState(false);
  const [bookmarkVisible, setBookmarkVisible] = useState(false);
  const bookmarkTrigger = useRef<HTMLButtonElement>(null);
  const bookmarkPopupRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const hoverOpened = useRef(false);
  function cancelHover() {
    window.clearTimeout(hoverTimer.current);
  }
  function hoverBookmarks() {
    cancelHover();
    if (
      bookmarkPopup ||
      !matchMedia("(min-width:601px) and (any-hover:hover)").matches
    )
      return;
    hoverTimer.current = window.setTimeout(() => {
      hoverOpened.current = true;
      setBookmarkPopup(true);
    }, 180);
  }
  function leaveBookmarks() {
    cancelHover();
    if (hoverOpened.current)
      hoverTimer.current = window.setTimeout(() => {
        if (
          !bookmarkPopupRef.current?.contains(document.activeElement) &&
          !document.querySelector(".bookmarks-popover [aria-expanded=true]")
        )
          setBookmarkPopup(false);
      }, 260);
  }
  function closeBookmarks() {
    setBookmarkPopup(false);
    bookmarkTrigger.current?.focus();
  }
  useEffect(() => {
    if (bookmarkPopup) {
      setBookmarkVisible(true);
      return;
    }
    const timer = window.setTimeout(
      () => setBookmarkVisible(false),
      reduceMotion() ? 0 : 550,
    );
    return () => window.clearTimeout(timer);
  }, [bookmarkPopup]);
  useEffect(() => {
    if (bookmarkPopup && bookmarkVisible && !hoverOpened.current) {
      bookmarkPopupRef.current
        ?.querySelector<HTMLButtonElement>(
          'button[aria-label="Close bookmarks"]',
        )
        ?.focus();
    }
  }, [bookmarkPopup, bookmarkVisible]);
  useEffect(() => {
    if (!bookmarkPopup) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeBookmarks();
    };
    const onPointer = (event: PointerEvent) => {
      if (
        !(event.target as Element).closest(".control-menu") &&
        !bookmarkPopupRef.current?.contains(event.target as Node) &&
        !bookmarkTrigger.current?.contains(event.target as Node)
      )
        setBookmarkPopup(false);
    };
    const media = matchMedia("(max-width: 600px)");
    const onResize = () => {
      if (media.matches) {
        setBookmarkPopup(false);
        setPanel("bookmarks");
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    media.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      media.removeEventListener("change", onResize);
    };
  }, [bookmarkPopup]);
  useEffect(() => {
    setBookmarkPopup(false);
    hoverOpened.current = false;
    return cancelHover;
  }, [panel, modal, workflow, suites.show]);
  const [allSearch, setAllSearch] = useState(() =>
    startsInDirectory || entry === "tools"
      ? (new URLSearchParams(location.search).get("q") ?? "").slice(0, 200)
      : "",
  );
  const searchInput = useRef<HTMLInputElement>(null);
  function changeSearch(value: string) {
    captureGrid();
    setAllSearch(value);
  }
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const view = modal || workflow || panel;
  function V(next: string) {
    if (["work", "results", "planning"].includes(next)) {
      setWorkflow(next);
      if (panel !== "tools" && panel !== "") setPanel("");
      setModal("");
    } else if (["recent", "settings"].includes(next)) {
      setPanel(next);
      setModal("");
    } else if (next) setModal(next);
    else if (modal) setModal("");
    else {
      setWorkflow("");
      setProblem(null);
      setOrigin(null);
    }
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
    [status, U] = useState<ModelStatus>("checking"),
    [drag, D] = useState(false);
  const ai = usePreference("ai", status === "available");
  const model = ai[0] && canPlan(status);
  const glow = usePreference("input-glow", true);
  const libraryPage = ["tools", "recent", "settings", "bookmarks"].includes(
    panel,
  );
  const [preview, setPreview] = useState<File | null>(null);
  const { menuRef, indicatorRef } = useMenuIndicator(panel);
  const { gridRef, captureGrid } = useGridMotion(
    selectedCategories,
    allSearch,
    panel === "tools" && !modal,
  );
  useLayoutEffect(() => {
    const grid = gridRef.current;
    const home = grid?.parentElement;
    const overlay = home?.querySelector(".home-overlay");
    if (panel || !home || !overlay) return;
    const sync = () =>
      home.style.setProperty("--header-height", overlay.clientHeight + "px");
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(overlay);
    return () => {
      observer.disconnect();
      home.style.removeProperty("--header-height");
    };
  }, [panel, gridRef]);
  const appRef = useRef<HTMLElement>(null);
  const previousPanel = useRef(panel);
  const pageTransition = useRef<ViewTransition | null>(null);
  const workflowRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = workflowRef.current;
    if (!element || !workflow || agentOpen || reduceMotion()) return;
    const context = gsap.context(() => {
      gsap.from(element, {
        opacity: 0,
        y: 16,
        scale: 0.985,
        duration: 0.55,
        ease: settleEase,
        clearProps: "opacity,transform",
      });
    }, element);
    return () => context.revert();
  }, [!!workflow]);
  const picker = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (
      !initialTool &&
      !initialPreset &&
      (startsInDirectory || entry === "tools")
    )
      startPage.noticeToolsVisit();
    if (location.hash) window.history.replaceState(null, "", location.pathname);
    void checkModel().then(U);
    if (vertoId) {
      window.history.replaceState(null, "", location.pathname);
      const key = "verto-" + vertoId;
      void chrome.storage.session
        .get(key)
        .then(async (data) => {
          await chrome.storage.session.remove(key);
          const item = data[key] as
            { prompt: string; created: number } | undefined;
          if (
            typeof item?.prompt !== "string" ||
            Date.now() - item.created > 60000
          )
            throw Error();
          setIncoming(item.prompt);
        })
        .catch(() => M("This Verto request expired. Enter it again."));
    }
  }, []);
  useEffect(() => {
    if (!incoming || status === "checking") return;
    setIncoming("");
    Q(incoming);
    if (!panel && !workflow && !busy && !query) void ask(incoming);
  }, [incoming, status]);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!modal) {
      element.close();
      return;
    }
    if (!element.open) element.showModal();
    element.scrollTo(0, 0);
    if (reduceMotion()) return;
    const tween = gsap.from(element, {
      opacity: 0,
      y: 10,
      duration: 0.24,
      ease: "power2.out",
      clearProps: "opacity,transform",
    });
    return () => {
      tween.revert();
    };
  }, [modal]);
  useLayoutEffect(() => {
    const app = appRef.current;
    const changed = previousPanel.current !== panel;
    previousPanel.current = panel;
    if (!changed || !app || pageTransition.current || reduceMotion()) return;
    const context = gsap.context(() => {
      gsap.from("[data-view-entrance]", {
        opacity: 0.68,
        y: 4,
        duration: 0.45,
        ease: settleEase,
        clearProps: "opacity,transform",
      });
    }, app);
    return () => context.revert();
  }, [panel]);
  const activeStep = Number(busy.match(/^(\d+) \//)?.[1] || 0);
  useEffect(() => {
    if (!workflow || modal) return;
    const card = document.querySelector(".workflow");
    if (!card) return;
    if (message)
      card
        .querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "nearest" });
    else if (workflow === "planning" || activeStep)
      card
        .querySelector(
          workflow === "planning" ? ".step:last-child" : ".running",
        )
        ?.scrollIntoView({ block: "nearest" });
    else if (workflow === "results") card.scrollTop = 0;
  }, [workflow, modal, message, steps.length, activeStep]);
  function show(v: string) {
    V(v);
    M("");
  }
  function navigate(next: string) {
    const previous = pageTransition.current;
    previous?.skipTransition();
    pageTransition.current = null;
    const update = () => {
      M("");
      setWorkflow("");
      setProblem(null);
      setOrigin(null);
      if (next === "tools" && panel !== "tools") startPage.noticeToolsVisit();
      setPanel(next);
      setModal("");
    };
    if (panel === next || reduceMotion() || !document.startViewTransition) {
      update();
      return;
    }
    const transition = document.startViewTransition(() => {
      if (pageTransition.current === transition) flushSync(update);
    });
    pageTransition.current = transition;
    transition.finished.finally(() => {
      if (pageTransition.current === transition) pageTransition.current = null;
    });
  }
  function openAllTools() {
    navigate("tools");
  }
  function clearCategories() {
    if (!selectedCategories.length) return;
    captureGrid();
    setSelectedCategories([]);
  }
  function selectCategory(category: string) {
    captureGrid();
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  }
  useLayoutEffect(() => {
    if (!panel) {
      setSelectedCategories([]);
    }
  }, [suite]);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (panel || !grid) return;
    // Fill the blurred header with cards. Stacked mobile layouts have no overlay padding.
    const inset = parseFloat(getComputedStyle(grid).paddingTop);
    const first = grid.querySelector<HTMLElement>(".tile");
    grid.scrollTop =
      !selectedCategories.length && inset && first
        ? Math.round(inset + first.offsetHeight * 0.15)
        : 0;
  }, [panel, suite, gridRef, selectedCategories.length]);
  const homeIds = new Set(suites.order);
  const homeGroups = Object.entries(groups)
    .filter(([category]) => selectedCategories.includes(category))
    .map(([category, ids]) => [category, ids.map(spec)] as const);
  const homeCount = selectedCategories.length
    ? homeGroups.reduce((count, [, tools]) => count + tools.length, 0)
    : homeIds.size;
  const homeCategories =
    selectedCategories.length ||
    Object.values(groups).filter((ids) => ids.some((id) => homeIds.has(id)))
      .length;
  const compatible = fileToolFilter(panel === "tools" ? files : []);
  const allGroups = Object.entries(groups)
    .filter(
      ([category]) =>
        !selectedCategories.length || selectedCategories.includes(category),
    )
    .map(
      ([category, ids]) =>
        [category, searchTools(ids.filter(compatible), allSearch)] as const,
    )
    .filter(([, tools]) => tools.length > 0);
  const matchingCount = allGroups.reduce(
    (sum, [, tools]) => sum + tools.length,
    0,
  );
  const toolsForHome = selectedCategories.length
    ? homeGroups
    : [["", suites.order.map(spec)] as const];
  useLayoutEffect(() => {
    if (panel === "tools") gridRef.current?.scrollTo(0, 0);
  }, [files, panel, gridRef]);
  function add(list: FileList | null) {
    if (!list?.length || busy || editing) return;
    const incoming = Array.from(list);
    F((current) => [...current, ...incoming]);
    if (workflow === "results") V("work");
    setProblem(null);
    R([]);
    M("");
  }
  useEffect(() => {
    let depth = 0;
    const isFileDrag = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const reset = () => {
      depth = 0;
      D(false);
    };
    const enter = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      depth++;
      if (!busy && !editing) D(true);
    };
    const over = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = busy ? "none" : "copy";
      if (!busy && !editing) D(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) D(false);
    };
    const drop = (event: DragEvent) => {
      reset();
      if (!isFileDrag(event)) return;
      event.preventDefault();
      const incoming = event.dataTransfer?.files;
      if (busy || editing || !incoming?.length) return;
      add(incoming);
      setModal("");
      if (libraryPage && panel !== "tools" && !workflow) setPanel("");
      if (workflow === "results") setWorkflow("work");
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("dragend", reset);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragend", reset);
      window.removeEventListener("blur", reset);
    };
  }, [busy, panel, workflow, agentOpen, editing]);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (
        modal !== "quick" &&
        modal !== "repeat" &&
        !busy &&
        !editing &&
        e.clipboardData?.files.length
      ) {
        e.preventDefault();
        add(e.clipboardData.files);
        if (workflow === "results") V("work");
      }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [busy, files, panel, workflow, editing, modal]);
  function choose(id: string, preset?: Step[]) {
    setPast([]);
    setFuture([]);
    setOutputName("");
    setProblem(null);
    setOrigin(null);
    S(preset ?? [step(id)]);
    A("");
    R([]);
    show("work");
  }
  function openSaved(plan: Step[]) {
    setBookmarkPopup(false);
    choose(plan[0].id, plan.map(reusableStep));
    A("Saved steps");
  }
  function change(next: Step[]) {
    if (steps.length) {
      setPast((history) => [...history.slice(-39), steps]);
      setFuture([]);
      setChanged([]);
    }
    setProblem(null);
    setQuickRecovery(undefined);
    S(next);
    R([]);
    M("");
  }
  function moveStep(index: number, offset: number) {
    const next = steps.slice();
    next.splice(index + offset, 0, ...next.splice(index, 1));
    change(next);
    requestAnimationFrame(() => {
      const moved =
        workflowRef.current?.querySelectorAll<HTMLDetailsElement>(
          "details.step",
        )[index + offset];
      if (moved) {
        moved.open = true;
        moved.querySelector("summary")?.focus();
      }
    });
  }
  const planner = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!agentOpen) {
      setChat([]);
      setPast([]);
      setFuture([]);
      setChanged([]);
    }
  }, [agentOpen]);
  const retry = message && agentOpen ? recovery(message, steps) : undefined;
  const mismatch =
    agentOpen && view === "work" ? conflict(files, steps) : undefined;
  function closeWorkflow() {
    if (window.history.state?.fromGrid && !agentOpen && !busy) {
      window.history.back();
      return;
    }
    if (view === "planning") {
      planner.current?.abort();
      B("");
      S([]);
    }
    show("");
  }
  useEffect(() => {
    if (!workflow) {
      setOutputName("");
      setPast([]);
      setFuture([]);
    }
  }, [workflow]);
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (
        !workflow ||
        workflow !== "work" ||
        busy ||
        editing ||
        modal ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey
      )
        return;
      if (
        (event.target as HTMLElement)?.closest(
          "input,textarea,[contenteditable=true]",
        )
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        rewind(event.shiftKey || key === "y");
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  function rewind(redo: boolean, request?: string) {
    const stack = redo ? future : past;
    const next = stack.at(-1);
    if (busy) return;
    if (!next) {
      if (request) {
        setChat((prev) => [
          ...prev,
          {
            request,
            reply: redo ? "Nothing to redo yet." : "No earlier edit to undo.",
          },
        ]);
        Q("");
      }
      return;
    }
    (redo ? setFuture : setPast)(stack.slice(0, -1));
    (redo ? setPast : setFuture)((history) => [...history, steps]);
    S(next);
    R([]);
    setProblem(null);
    show("work");
    if (!agentOpen) return;
    setChanged(next.filter((item) => !steps.includes(item)));
    setChat((prev) => [
      ...prev,
      {
        request,
        reply: redo ? "Restored the last change." : "Undid the last change.",
      },
    ]);
    if (request) Q("");
  }
  function applyEdit(next: Step[], reply: string) {
    change(next);
    setChanged(next.filter((item) => !steps.includes(item)));
    setChat((prev) => [...prev, { reply }]);
    show("work");
  }
  useEffect(() => {
    if (!changed.length || !agentOpen) return;
    const card =
      workflowRef.current?.querySelector<HTMLDetailsElement>(".step.changed");
    if (card) {
      card.open = true;
      card.scrollIntoView({
        block: "nearest",
        behavior: reduceMotion() ? "instant" : "smooth",
      });
    }
    const timer = setTimeout(() => setChanged([]), 1900);
    return () => clearTimeout(timer);
  }, [changed, agentOpen]);
  async function ask(request = query, confirmed = false, cloud = false) {
    if (busy) return;
    request = request.trim();
    const previous = agentOpen ? steps : [];
    if (agentOpen && /^(undo|redo)$/i.test(request))
      return rewind(request.toLowerCase() === "redo", request);

    setProblem(null);
    const controller = new AbortController();
    planner.current = controller;
    const { signal } = controller;
    const useModel = model && !confirmed && !cloud;
    const reset = /^start (?:over|again)\b[:,]?\s*/i;
    const base = reset.test(request) ? [] : previous;
    const command = request.replace(reset, "");
    const kinds = [...new Set(files.map(fileKind))];
    let kind = kinds.length === 1 ? kinds[0] : "unknown";
    let versionKind = kind;
    for (const s of base) {
      if (s.id === "versions") versionKind = kind;
      if (s.id !== "zip") kind = outputKind(s, kind);
    }
    if (!agentOpen) {
      const rect = appRef
        .current!.querySelector(".dock")!
        .getBoundingClientRect();
      setOrigin({ rect, prompt: request });
      S([]);
      R([]);
      V("planning");
    } else if (!previous.length) V("planning");
    setChat((prev) => [
      ...prev,
      { request: cloud ? "Ask cloud AI" : request || "Empty request" },
    ]);
    A(cloud ? "Cloud AI" : useModel ? "On-device AI" : "Quick commands");
    B("Matching your request to available tools…");
    M("");
    function requestClarification(issue: Clarification) {
      if (signal.aborted) return;
      S(previous);
      A(agentOpen && source ? source : "Quick commands");
      setProblem(issue);
      V(agentOpen ? workflow : "work");
      setChat((prev) => [...prev, { reply: issue.reason }]);
    }
    try {
      if (command.length > 2000)
        throw Error("Describe a task in up to 2,000 characters.");
      const edit =
        editOutputs(command, base, versionKind) ??
        (taskClauses(command).length === 1
          ? directEdit(command, base)
          : undefined);
      const local = () =>
        plan(
          command,
          files,
          false,
          undefined,
          signal,
          kind,
          base,
          suites.priority,
        );
      const generate = async () => {
        if (edit) return { steps: edit, source: "Quick commands" };
        if (cloud) {
          if (containsPrivateInstruction(command))
            throw new UnclearIntent(
              "Enter private values in the local tool editor before using a planner.",
            );
          return remotePlan(
            command,
            kind === "unknown" ? kinds : [kind],
            signal,
            suites.priority,
          );
        }
        try {
          return await local();
        } catch (error) {
          // Only unfamiliar, single, non-sensitive requests should reach AI.
          // A known task with an invalid setting or an unclear multi-step plan
          // needs an answer from the user instead of an invented operation.
          if (
            !useModel ||
            !(error instanceof UnclearIntent) ||
            !error.mayUseModel
          )
            throw error;
        }
        try {
          return await plan(
            command,
            files,
            true,
            (status, partial) => {
              if (signal.aborted) return;
              B(status);
              if (!previous.length) S(partial);
            },
            signal,
            kind,
            base,
            suites.priority,
          );
        } catch (error) {
          if (signal.aborted) return;
          void checkModel().then(U);
          throw error;
        }
      };
      const result = await generate();
      if (!result || signal.aborted) return;
      const next = edit ?? integrate(base, result.steps, command);
      if (next.length > 12) throw Error("You can add up to 12 steps.");
      next.forEach(checkPlanSettings);
      const incompatibility = conflict(files, next);
      if (incompatibility) {
        requestClarification({ reason: incompatibility.reason });
        return;
      }
      if (useModel && status !== "available") void checkModel().then(U);
      if (result.source !== "Quick commands") {
        requestClarification({
          reason:
            "Verto interpreted your request. Confirm these suggested steps before using them.",
          suggestion: next
            .map((s) => spec(s.id).label + " · " + describe(s))
            .join(" → "),
          proposal: { steps: next, source: result.source },
        });
        return;
      }
      if (previous.length) change(next);
      else {
        S(next);
        R([]);
      }
      setChanged(
        previous.length ? next.filter((s) => !previous.includes(s)) : [],
      );
      setChat((prev) => [...prev, { reply: summary(previous, next) }]);
      Q("");
      A(result.source);
      show("work");
    } catch (e) {
      requestClarification(
        cloud
          ? { reason: err(e) }
          : clarify(command, files, e, suites.priority),
      );
    } finally {
      if (planner.current === controller) {
        planner.current = null;
        B("");
      }
    }
  }

  const [openStep, setOpenStep] = useState<number | null>(null);
  useEffect(() => {
    if (!agentOpen) setOpenStep(null);
  }, [agentOpen]);
  const reviewed = useRef(new WeakMap<Step, File[]>());
  const pendingReview = (item: Step) =>
    reviewed.current.get(item) === files ? undefined : reviewReason(item);
  const reviewAt =
    agentOpen && view === "work"
      ? steps.findIndex((item) => !!pendingReview(item))
      : -1;
  const missingFiles =
    !files.length &&
    steps.length > 0 &&
    !generates(steps[0].id) &&
    (!Object.hasOwn(steps[0].p, "data") ||
      ["mockup", "mosaic"].includes(steps[0].id));
  const flattening = steps.some(
    (s) =>
      s.id === "pdfCompress" ||
      (s.id === "compress" && files.some((f) => fileKind(f) === "pdf")),
  );

  // Keep a preview-first path for unresolved edits and PDF compression.
  const canDownloadPlan =
    agentOpen &&
    view === "work" &&
    files.length > 0 &&
    reviewAt === -1 &&
    !mismatch &&
    !flattening &&
    !problem &&
    steps.every(({ id, p }) =>
      spec(id).fields.every(([key]) => optional(id, key) || p[key]?.trim()),
    );

  function finishVisual(value: Step | null) {
    if (!editing) return;
    setEditing(null);
    if (value) reviewed.current.set(value, files);
    editing.resume(value);
  }
  async function process(
    zip = false,
    download = false,
    shortcut?: Step | Step[],
  ) {
    const repeat = Array.isArray(shortcut) ? shortcut : undefined;
    const quick = Array.isArray(shortcut) ? undefined : shortcut;
    if (busy) return;
    if (!zip && !shortcut && missingFiles) {
      picker.current?.click();
      return;
    }
    setProblem(null);
    M("");
    B("Starting…");
    setQuickReceipt(undefined);
    setQuickRecovery(undefined);
    setQuickRunning(quick?.id ?? "");
    const directStudio =
      download &&
      !zip &&
      !shortcut &&
      !agentOpen &&
      workflow === "work" &&
      (!!studioDownloadLabel(steps, files) ||
        (steps.length === 1 && isPdfExport(steps[0].id, files)));
    const imageCandidate =
      quick ??
      (repeat?.length === 1 ? repeat[0] : directStudio ? steps[0] : undefined);
    try {
      const inputs = zip ? results : files;
      const quickImage =
        imageCandidate && isQuickImage(imageCandidate.id, inputs)
          ? imageCandidate
          : undefined;
      const expected = quickImage
        ? await checkQuickImageInputs(inputs, quickImage)
        : [];
      const pdfCandidate =
        imageCandidate ??
        (download && !repeat && !zip && steps.length === 1
          ? steps[0]
          : undefined);
      const quickPdf =
        pdfCandidate && isPdfExport(pdfCandidate.id, inputs)
          ? pdfCandidate
          : undefined;
      let pdfExpected = quickPdf
        ? pdfExportPlan(quickPdf, await inspectPdfBatch(inputs))
        : undefined;
      const operations =
        repeat?.slice() ??
        (quick ? [quick] : zip ? [step("zip")] : steps.slice());
      const out = await run(
        inputs,
        operations,
        B,
        async (batch, index, item) => {
          if (zip || shortcut || !batch.length) return item;
          const reason = agentOpen
            ? pendingReview(item)
            : source === "Saved steps" && reviewed.current.get(item) !== files
              ? freshChoice(item.id)
              : undefined;
          if (!reason) return item;
          B("Waiting for your review…");
          const value = await new Promise<Step | null>((resume) =>
            setEditing({ files: batch, index, step: item, reason, resume }),
          );
          if (!value) throw Error("Stopped. Your settings are still here.");
          if (quickPdf === item && pdfExpected && value !== item)
            pdfExpected = pdfExportPlan(value, pdfExpected.order);
          const previousSteps = operations.slice();
          operations[index] = value;
          if (value !== item) {
            S(operations.slice());
            if (agentOpen) {
              setPast((previous) => [...previous.slice(-39), previousSteps]);
              setFuture([]);
            }
          }
          B(
            index + 1 + " / " + operations.length + " · " + spec(item.id).label,
          );
          return value;
        },
      );
      const proof = quickImage
        ? await verifyQuickImage(inputs, out, quickImage, expected)
        : quickPdf && pdfExpected
          ? await verifyPdfExport(quickPdf, out, pdfExpected)
          : undefined;
      if (download) {
        const rawProduct =
          out.length > 1 ? await archive(out, "omniverto") : out[0];
        const product = directStudio
          ? exportName(rawProduct, outputName)
          : rawProduct;
        if (out.length === 1) out[0] = product;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(product);
        link.download = product.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        if (directStudio) {
          setQuickReceipt({
            inputs,
            plan: steps,
            text:
              proof ??
              "Download started · " + product.name + " · " + size(product.size),
          });
        } else if (proof) setQuickReceipt({ inputs, text: proof });
      }
      if (!quick && !(download && zip)) R(out);
      // Bundling from results is the final step of the same job.
      const bundled = zip && steps.length < 12;
      const completed = bundled ? [...steps, ...operations] : operations;
      if (bundled && !download) S(completed);
      const recent = recentOutputs(bundled ? files : inputs, completed, out);
      H((h) => [...recent, ...h].slice(0, 20));
      if (repeat) {
        S(operations);
        setOrigin(null);
        A("Saved steps");
        V("results");
      } else if (quick) setModal("");
      else if (!directStudio) V("results");
    } catch (e) {
      const message = err(e);
      if (quick && isQuickImage(quick.id, files)) {
        const adjustment = quickImageAdjustment(quick, e);
        if (adjustment) {
          setQuickId(quick.id);
          setQuickDraft(quick);
          setQuickRecovery(adjustment);
          setModal("quick");
        }
      }
      if (directStudio && imageCandidate)
        setQuickRecovery(quickImageAdjustment(imageCandidate, e));
      M(message);
    } finally {
      setQuickRunning("");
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
  const composerProps = {
    files,
    busy: !!busy,
    onSubmit: () => ask(),
    onPreview: (file: File) => {
      setPreview(file);
      show("original");
    },
    onFilesChange: (next: File[]) => {
      if (workflow && source === "Saved steps" && !next.length)
        S(steps.map(reusableStep));
      F(next);
      R([]);
      M("");
      setProblem(null);
      if (workflow === "results") V("work");
    },
  };
  const dropTarget = (
    <div
      className="drop"
      data-active={drag && !busy}
      aria-hidden={!drag || !!busy}
    >
      <div className="drop-prompt">
        <PaperFolder kind="upload" />
        <strong>Drop to add files</strong>
        <small>
          <LockKeyhole size={15} /> Files stay on this device
        </small>
      </div>
    </div>
  );
  const manual = !agentOpen && view === "work";
  const inStudio = !!workflow && !agentOpen;
  const pdfStudio =
    manual && steps.length === 1 && isPdfExport(steps[0].id, files);
  const pdfBatch = usePdfBatch(
    files,
    files.length > 0 &&
      files.every((file) => fileKind(file) === "pdf") &&
      ((!panel && !workflow) || pdfStudio),
  );
  const studioPdfState = pdfStudio
    ? pdfPlanState(steps[0], pdfBatch)
    : undefined;
  const directLabel = manual
    ? studioPdfState
      ? (studioPdfState.plan?.label ??
        (steps[0].id === "merge" ? "Download merged PDF" : "Download pages"))
      : studioDownloadLabel(steps, files)
    : undefined;
  const repeats = useMemo(
    () =>
      !workflow && (!panel || panel === "tools") && files.length
        ? repeatPlans(files, bookmarks, history, suites.priority)
        : [],
    [workflow, panel, files, bookmarks, history, suites.priority],
  );
  const repeatButton = repeats.length > 0 && (
    <button
      type="button"
      className="glass repeat-trigger"
      aria-haspopup="dialog"
      disabled={!!busy}
      onClick={() => show("repeat")}
    >
      <RotateCcw size={16} /> Use again
      {!panel && <span>{planName(repeats[0].steps)}</span>}
      {repeats.length > 1 && <b>{repeats.length}</b>}
    </button>
  );
  const homeShortcuts =
    !panel && !workflow
      ? files.length
        ? quickTools(files, history, suites.priority)
        : suite.quick.map(spec)
      : [];
  const homeImageActions = files.length
    ? homeShortcuts
        .filter(({ id }) => isQuickImage(id, files))
        .map(({ id }) => quickPreset(id, files, history).item)
    : [];
  const homeImageNotes = quickHomeNotes(homeImageActions);
  const homePdfActions = files.length
    ? homeShortcuts
        .filter(({ id }) => isPdfExport(id, files))
        .map(({ id }) => quickPreset(id, files, history).item)
    : [];
  const homeMerge = homePdfActions.find((item) => item.id === "merge");
  const homeMergeOrder = homeMerge
    ? (pdfPlanState(homeMerge, pdfBatch).plan?.order.map((doc) => doc.file) ??
      files)
    : [];
  function openQuick(item: Step) {
    setQuickId(item.id);
    setQuickDraft(item);
    setQuickRecovery(undefined);
    show("quick");
  }

  useToolNavigation(
    panel,
    inStudio && steps.length === 1 ? steps[0].id : undefined,
    (id) => {
      if (busy) {
        if (!id && inStudio && steps.length === 1) window.history.forward();
        else if (id && !inStudio) window.history.back();
        return;
      }
      setEditing(null);
      setModal("");
      if (id) choose(id);
      else {
        setWorkflow("");
        setOrigin(null);
        setProblem(null);
        M("");
      }
    },
  );
  const bookmarkButton = (
    <button
      title={
        bookmarked
          ? "Bookmarked"
          : steps.length === 1
            ? "Bookmark tool"
            : "Bookmark steps"
      }
      disabled={!steps.length || !!busy || bookmarked}
      onClick={() => saveBookmark(planName(steps), steps)}
    >
      <Bookmark size={16} />{" "}
      {bookmarked
        ? "Bookmarked"
        : steps.length === 1
          ? "Bookmark tool"
          : "Bookmark steps"}
    </button>
  );
  function quickChoice() {
    const preset = quickPreset(quickId, files, history);
    const item = quickDraft ?? preset.item;
    const imageAction = isQuickImage(item.id, files);
    const action = imageAction
      ? quickImageAction(item, files.length)
      : undefined;
    const issue = imageAction ? quickImageIssue(item) : "";
    const adjustment = imageAction
      ? (quickRecovery ?? quickImageAdjustment(item, issue))
      : undefined;
    const { label, Icon, fields, hint } = spec(quickId);
    function edit(patch: Record<string, string>) {
      setQuickDraft(step(item.id, { ...item.p, ...patch }));
      setQuickRecovery(undefined);
      M("");
    }
    return (
      <article className="quick-choice">
        <div className="top">
          <span>
            <Icon size={23} />
          </span>
          <div>
            <h2>{label}</h2>
            <small>
              {files.length === 1 ? files[0].name : files.length + " files"}
            </small>
          </div>
          <button aria-label="Close" disabled={!!busy} onClick={() => show("")}>
            <X size={19} />
          </button>
        </div>
        <div className="quick-scroll">
          {!imageAction && !busy && <LivePreview files={files} s={item} />}
          {imageAction ? (
            <section className="quick-image-fields">
              {fields.map(([key, title, , options]) => (
                <div className="quick-format" key={key}>
                  {options ? (
                    <>
                      <strong>{title}</strong>
                      <Picker
                        label={title}
                        options={options.map((value) => ({
                          value,
                          label:
                            key === "format" ? imageFormatLabel(value) : value,
                        }))}
                        value={item.p[key]}
                        onSelect={(value) => edit({ [key]: value })}
                        disabled={!!busy}
                      />
                    </>
                  ) : (
                    <label>
                      <strong>{title}</strong>
                      <TextInput
                        aria-label={title}
                        inputMode="numeric"
                        value={item.p[key]}
                        onChange={(event) =>
                          edit({ [key]: event.target.value })
                        }
                        disabled={!!busy}
                      />
                    </label>
                  )}
                </div>
              ))}
            </section>
          ) : (
            fields.length > 0 && (
              <section>
                <strong>
                  {preset.previous ? "Last used settings" : "Default settings"}
                </strong>
                <dl>
                  {fields.map(([key, title]) => (
                    <div key={key}>
                      <dt>{title}</dt>
                      <dd>
                        {["width", "height"].includes(key) &&
                        item.p[key] === "0"
                          ? "Auto"
                          : key === "format"
                            ? item.p[key].toUpperCase()
                            : item.p[key]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          )}
          {imageAction && !busy && !issue && !message && (
            <LivePreview files={files} s={item} />
          )}
          {!imageAction && <p>{hint}</p>}
          {!imageAction && message && <p role="alert">{message}</p>}
        </div>
        {imageAction && quickImageNotes(item).length > 0 && (
          <p id="quick-image-dialog-note" className="conversion-note">
            {quickImageNotes(item).join(" ")}
          </p>
        )}
        {imageAction && (message || issue) && (
          <div className="quick-adjustment" role="alert">
            <p>{message || issue}</p>
            {adjustment && (
              <button
                className="pill"
                onClick={() => edit(adjustment.patch)}
                disabled={!!busy}
              >
                {adjustment.label}
              </button>
            )}
          </div>
        )}
        {busy ? (
          <p role="status">
            <LoaderCircle className="planning-spinner" size={18} /> {busy}
          </p>
        ) : (
          <div className="quick-actions">
            <button className="pill" onClick={() => choose(quickId, [item])}>
              <Plus size={17} /> Build steps
            </button>
            <button
              className="primary"
              disabled={!!issue}
              aria-describedby={
                imageAction && quickImageNotes(item).length
                  ? "quick-image-dialog-note"
                  : undefined
              }
              onClick={() => void process(false, true, item)}
            >
              <Download size={17} />
              {action
                ? item.id === "convert"
                  ? action.title
                  : "Download " + action.detail
                : "Download now"}
            </button>
          </div>
        )}
        {files.length > 1 && !imageAction && (
          <small>Multiple results download together as a ZIP.</small>
        )}
      </article>
    );
  }
  const content = (
    <article data-phase={view}>
      <div className="top">
        <h2>
          {
            {
              original: "Original file",
              tools: "All tools",
              recent: "Recent files",
              work:
                agentOpen && !steps.length
                  ? "Let’s clarify your request"
                  : "Your steps",
              extension: "Chrome extension",
              privacy: <span className="highlight">On-device processing</span>,
              planning: "Verto is preparing your steps",
              results: "Ready to download",
            }[view]
          }
        </h2>
        <button
          className="workflow-close"
          disabled={!!busy && view !== "planning"}
          aria-label="Close"
          title={view === "planning" ? "Cancel planning" : "Close"}
          onClick={closeWorkflow}
        >
          <X size={19} />
        </button>
      </div>
      <fieldset disabled={!!busy}>
        {view === "original" && preview && <Result f={preview} />}
        {view === "privacy" && (
          <>
            <div className="device-summary">
              <PaperFolder kind="device" />
              <div>
                <h3>Your files stay on this device</h3>
                <p>
                  Closing or reloading this tab clears recent files. Your
                  bookmarks and settings stay saved.
                </p>
              </div>
            </div>
            <label className="setting-row">
              <span className="setting-icon">
                <Sparkles size={20} />
              </span>
              <span>
                <strong>Use Chrome’s local AI</strong>
                <small>{modelMessages[status]}</small>
              </span>
              <Toggle
                aria-label="Use Chrome’s local AI"
                checked={model}
                disabled={!canPlan(status)}
                onChange={(e) => ai[1](e.target.checked)}
              />
            </label>
            {plannerURL && (
              <p>
                “Ask cloud AI” sends your current instructions, file types and
                preferred tool IDs to Cloudflare. Your files stay here.
              </p>
            )}
            <p className="device-note">
              Ask Verto to “Resize to 800px, convert to JPG and zip”. Quick
              commands work even with AI off. Review the steps before running.
            </p>
          </>
        )}
        {view === "extension" && <ExtensionGuide />}
        {agentOpen && view === "work" && !steps.length ? (
          <p className="awaiting-input">
            Confirm a suggestion or edit your request to choose your steps.
          </p>
        ) : (
          (view === "work" || view === "planning") && (
            <>
              <div className="caption">
                <span role="status">
                  {busy ||
                    (missingFiles
                      ? "Add files to run these steps."
                      : reviewAt >= 0
                        ? "Step " +
                          (reviewAt + 1) +
                          " will pause for input. " +
                          pendingReview(steps[reviewAt])
                        : steps.length +
                          (steps.length === 1
                            ? " step ready"
                            : " steps ready"))}
                </span>
                {canDownloadPlan && !busy && (
                  <button
                    type="button"
                    className="direct-save"
                    title="Run these steps and save the result. Multiple files download together as a ZIP."
                    onClick={() => void process(false, true)}
                  >
                    <Download size={16} /> Run &amp; download
                  </button>
                )}
              </div>
              {flattening && !mismatch && view === "work" && (
                <p className="processing-note">
                  Compressing a PDF can flatten its pages. Links, forms and
                  selectable text may be lost.
                </p>
              )}
              {mismatch && (
                <div className="compatibility" role="alert">
                  {mismatch.reason}
                  {mismatch.fix && (
                    <button
                      onClick={() =>
                        applyEdit(mismatch.fix!, summary(steps, mismatch.fix!))
                      }
                    >
                      {mismatch.label}
                    </button>
                  )}
                </div>
              )}
              <div className="sequence">
                {steps.map(({ id, p }, i) => (
                  <details
                    className={
                      "step" +
                      (agentOpen && changed.includes(steps[i])
                        ? " changed"
                        : "") +
                      (activeStep === i + 1 ? " running" : "")
                    }
                    style={{
                      animationDelay:
                        agentOpen && view === "planning"
                          ? Math.min(i, 3) * 0.05 + "s"
                          : "0s",
                    }}
                    key={i + id}
                    onToggle={(e) => {
                      if (i > 0 && hasEditor(id) && files.length && !mismatch) {
                        const opened = e.currentTarget.open;
                        setOpenStep((old) =>
                          opened ? i : old === i ? null : old,
                        );
                      }
                    }}
                    open={
                      view === "work" &&
                      (i === 0 ||
                        !files.length ||
                        !hasEditor(id) ||
                        openStep === i ||
                        !!mismatch)
                    }
                  >
                    <summary>
                      <span className={"badge " + spec(id).color}>
                        {activeStep > i + 1 ? (
                          <Check size={16} />
                        ) : agentOpen ? (
                          <StepIcon id={id} />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <strong>
                        {agentOpen && (
                          <span className="step-index">{i + 1}.</span>
                        )}
                        {spec(id).label}
                      </strong>
                      <span className="brief">{describe(steps[i])}</span>
                      <ChevronDown size={16} />
                    </summary>
                    {steps.length > 1 && (
                      <div className="top step-tools">
                        <button
                          type="button"
                          disabled={!i}
                          aria-label="Move step up"
                          onClick={() => moveStep(i, -1)}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          disabled={i === steps.length - 1}
                          aria-label="Move step down"
                          onClick={() => moveStep(i, 1)}
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          aria-label="Remove step"
                          onClick={() =>
                            change(steps.filter((_, j) => j !== i))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                    {view === "work" && (
                      <InlineEditor
                        upload={() => picker.current?.click()}
                        capture={(file) => composerProps.onFilesChange([file])}
                        active={!i || openStep === i}
                        files={files}
                        steps={steps}
                        index={i}
                        update={(patch, source) => {
                          const next = withChoices(
                            { id, p: { ...p, ...patch } },
                            source === "metadata" ? [] : Object.keys(patch),
                            steps[i],
                          );
                          if (
                            reviewed.current.get(steps[i]) === files &&
                            (!Object.hasOwn(patch, "text") || patch.text.trim())
                          )
                            reviewed.current.set(next, files);
                          const updated = steps.map((s, j) =>
                            i === j ? next : s,
                          );
                          if (source === "metadata") S(updated);
                          else change(updated);
                        }}
                      />
                    )}
                  </details>
                ))}
              </div>
              {view === "work" && (
                <>
                  <div className="actions plan-actions">
                    {bookmarkButton}
                    <ToolPicker
                      count={steps.length}
                      onSelect={(id) => {
                        setOpenStep(steps.length);
                        change([...steps, step(id)]);
                      }}
                    />
                    <button
                      className="primary"
                      disabled={!!mismatch}
                      onClick={() => process()}
                    >
                      <Check size={17} />{" "}
                      {steps.length > 1 ? "Run all steps" : "Run tool"}
                    </button>
                  </div>
                </>
              )}
            </>
          )
        )}
        {view === "results" && (
          <>
            {files.length > 0 &&
              !generates(steps[0]?.id) &&
              !results.every((f) => /\.zip$/i.test(f.name)) && (
                <ResultComparison files={files} outputs={results} />
              )}
            {results.map((f, i) => (
              <Result
                key={results.length + "-" + i}
                f={f}
                onName={(file) =>
                  R((prev) => prev.map((entry, j) => (i === j ? file : entry)))
                }
              />
            ))}
            <div className="actions">
              {!agentOpen && bookmarkButton}
              <button onClick={() => show("work")}>Edit steps</button>
              {results.length > 1 && (
                <button onClick={() => process(true)}>Bundle ZIP</button>
              )}
              <button
                onClick={() => {
                  F(results);
                  Q("");
                  show("");
                }}
              >
                Use results
              </button>
            </div>
          </>
        )}
      </fieldset>
      {busy && view === "results" && <p role="status">{busy}</p>}
      {message && !manual && !agentOpen && <p role="alert">{message}</p>}
    </article>
  );
  const promptComposer = (
    <Composer {...composerProps}>
      {upload}
      <TextInput
        disabled={!!busy}
        aria-label="File instructions"
        placeholder={
          agentOpen && steps.length
            ? "Ask Verto for a change…"
            : "Ask Verto to resize, convert or compress…"
        }
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
      <button className="send" disabled={!!busy} aria-label="Plan request">
        {busy ? (
          <LoaderCircle className="planning-spinner" size={18} />
        ) : (
          <ArrowUp />
        )}
      </button>
    </Composer>
  );
  const workflowCard =
    workflow && !modal ? (
      <section
        ref={workflowRef}
        className={inStudio ? "studio-shell" : "workflow glass workflow-inline"}
        aria-label="File editor"
      >
        {manual ? (
          <ToolStudio
            name={outputName}
            setName={setOutputName}
            undo={past.length ? () => rewind(false) : undefined}
            redo={future.length ? () => rewind(true) : undefined}
            folder={(list) => composerProps.onFilesChange(list)}
            steps={steps}
            files={files}
            busy={busy}
            message={message}
            bookmark={bookmarkButton}
            close={closeWorkflow}
            addFiles={() => picker.current?.click()}
            onCapture={(file) => composerProps.onFilesChange([file])}
            removeFile={(at) =>
              composerProps.onFilesChange(files.filter((_, i) => at !== i))
            }
            change={(next, edited) => {
              if (
                edited &&
                source === "Saved steps" &&
                files.length &&
                !["sign", "redact"].includes(edited.id)
              )
                reviewed.current.set(edited, files);
              change(next);
            }}
            execute={() => void process()}
            download={directLabel ? () => void process(false, true) : undefined}
            downloadLabel={directLabel}
            downloadDisabled={!!studioPdfState && !studioPdfState.plan}
            receipt={
              quickReceipt?.inputs === files && quickReceipt.plan === steps
                ? quickReceipt.text
                : undefined
            }
            adjustment={
              directLabel && message && quickRecovery
                ? {
                    label: quickRecovery.label,
                    apply: () =>
                      change([
                        step(steps[0].id, {
                          ...steps[0].p,
                          ...quickRecovery.patch,
                        }),
                      ]),
                  }
                : undefined
            }
          />
        ) : (
          content
        )}
      </section>
    ) : null;
  return (
    <main
      data-studio={inStudio || undefined}
      data-glow={glow[0] ? "on" : "off"}
      ref={appRef}
      className={
        panel ? (libraryPage ? "tools-page" : "workspace") : "home-page"
      }
    >
      <input
        hidden
        multiple
        type="file"
        ref={picker}
        onChange={(e) => {
          add(e.target.files);
          if (workflow === "results") V("work");
          e.target.value = "";
        }}
      />
      <div
        className={!panel ? "home-overlay" : "app-header"}
        onWheel={(event) => {
          if (!panel && !inStudio) {
            const grid =
              event.currentTarget.parentElement?.querySelector(".home-tools");
            grid?.scrollBy({ top: event.deltaY, left: event.deltaX });
          }
        }}
      >
        <header inert={!!busy}>
          <div className="brand">
            <img
              className="brand-mark"
              src="./omniverto.svg"
              width="36"
              height="36"
              alt=""
            />
            <span>
              omni
              <span className="brand-accent">verto</span>
            </span>
          </div>
          <nav
            ref={menuRef}
            className="glass main-menu"
            aria-label="Main navigation"
          >
            <span
              ref={indicatorRef}
              className="menu-indicator"
              aria-hidden="true"
            />
            <button
              aria-label="Home"
              title="Home"
              aria-current={!panel ? "page" : undefined}
              onClick={() => navigate("")}
            >
              <House aria-hidden="true" />
            </button>
            <button
              aria-current={panel === "tools" ? "page" : undefined}
              onClick={openAllTools}
            >
              <LayoutGrid aria-hidden="true" />
              All tools
            </button>
            <button
              aria-current={panel === "recent" ? "page" : undefined}
              onClick={() => navigate("recent")}
            >
              <Clock3 aria-hidden="true" />
              Recents
            </button>
            <button
              aria-current={panel === "settings" ? "page" : undefined}
              onClick={() => navigate("settings")}
            >
              <Settings aria-hidden="true" />
              Settings
            </button>
          </nav>
          <div className="header-actions">
            <SuiteButton s={suites} />
            <button
              aria-label={
                agentOpen && source === "Cloud AI"
                  ? "Files on device"
                  : "On device"
              }
              className="privacy"
              aria-haspopup="dialog"
              onClick={() => show("privacy")}
            >
              <LockKeyhole size={16} />{" "}
              {agentOpen && source === "Cloud AI"
                ? "Files on device"
                : "On device"}
            </button>
          </div>
        </header>
        {suites.show && <SuiteMenu s={suites} />}
        {suites.failed && (
          <span role="alert" className="suite-note">
            Storage unavailable. Changes apply to this visit only.
          </span>
        )}
        {!panel && !workflow && (
          <>
            <h1 data-view-entrance>
              All your file tools{" "}
              <span className="highlight">in one place</span>.
            </h1>
            <p className="home-description" data-view-entrance>
              <span>Convert, compress and transform anything.</span>
              <span className="description-divider" aria-hidden="true" />
              <span role="status">
                {selectedCategories.length
                  ? `${homeCount} matching ${homeCount === 1 ? "tool" : "tools"}`
                  : `${homeCount} ${homeCount === 1 ? "tool" : "tools"} · ${homeCategories} ${homeCategories === 1 ? "category" : "categories"}`}
              </span>
            </p>
            <div className="home-controls" data-view-entrance>
              <CategoryFilters
                home
                selected={selectedCategories}
                select={selectCategory}
                clear={clearCategories}
              />
              {promptComposer}
              {message && !workflow && !modal && <p role="alert">{message}</p>}
              <div className="home-shortcuts">
                {homeShortcuts.length > 0 && (
                  <div
                    role="group"
                    aria-label={
                      files.length ? "Quick tools" : "Suite shortcuts"
                    }
                    className="quick-tools"
                  >
                    {homeShortcuts.map(({ id, label, color, Icon }) => {
                      const imageItem = homeImageActions.find(
                        (item) => item.id === id,
                      );
                      const pdfItem = homePdfActions.find(
                        (item) => item.id === id,
                      );
                      const exportItem = imageItem ?? pdfItem;
                      if (exportItem) {
                        const pdfState = pdfItem
                          ? pdfPlanState(pdfItem, pdfBatch)
                          : undefined;
                        const pdfPlan = pdfState?.plan;
                        const action = imageItem
                          ? quickImageAction(imageItem, files.length)
                          : {
                              title: pdfPlan?.title ?? label,
                              displayDetail:
                                pdfPlan?.detail ??
                                (pdfBatch.loading
                                  ? "Checking pages…"
                                  : "Review files"),
                              label: pdfPlan
                                ? pdfPlan.title +
                                  " · " +
                                  pdfPlan.detail +
                                  " · " +
                                  pdfPlan.label
                                : label,
                            };
                        const issue = imageItem
                          ? quickImageIssue(imageItem)
                          : pdfState?.issue;
                        return (
                          <div
                            className="quick-image-action"
                            key={id}
                            data-quick-tool={id}
                          >
                            <div className="glass quick-image-buttons">
                              <button
                                type="button"
                                className="primary quick-image-download"
                                aria-label={action.label}
                                aria-description={
                                  imageItem
                                    ? quickImageNotes(imageItem).join(" ") ||
                                      undefined
                                    : undefined
                                }
                                aria-describedby={
                                  id === "merge"
                                    ? "home-merge-order"
                                    : undefined
                                }
                                disabled={
                                  !!busy || !!issue || (!!pdfItem && !pdfPlan)
                                }
                                onClick={() =>
                                  void process(false, true, exportItem)
                                }
                              >
                                {quickRunning === id ? (
                                  <LoaderCircle
                                    size={17}
                                    className="planning-spinner"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Download size={17} aria-hidden="true" />
                                )}
                                <span className="quick-image-label">
                                  <span>
                                    {quickRunning === id
                                      ? "Working…"
                                      : action.title}
                                  </span>
                                  {action.displayDetail && (
                                    <small>{action.displayDetail}</small>
                                  )}
                                </span>
                              </button>
                              <button
                                type="button"
                                className="quick-image-edit"
                                aria-label={
                                  id === "merge"
                                    ? "Edit merge file order"
                                    : id === "split"
                                      ? "Choose pages to split"
                                      : id === "convert"
                                        ? "Edit conversion format or add steps"
                                        : "Edit " +
                                          label.toLowerCase() +
                                          " settings or add steps"
                                }
                                title={
                                  id === "merge"
                                    ? "Edit file order"
                                    : id === "split"
                                      ? "Choose pages"
                                      : "Edit settings or add steps"
                                }
                                aria-haspopup={pdfItem ? undefined : "dialog"}
                                disabled={!!busy}
                                onClick={() =>
                                  pdfItem
                                    ? choose(id, [pdfItem])
                                    : openQuick(exportItem)
                                }
                              >
                                <SlidersHorizontal
                                  size={17}
                                  aria-hidden="true"
                                />
                                <span>
                                  {id === "merge"
                                    ? "Order"
                                    : id === "split"
                                      ? "Pages"
                                      : "Edit"}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      }
                      const preset = files.length
                        ? quickPreset(id, files, history)
                        : null;
                      const showChoice = preset && !preset.needsSetup;
                      return (
                        <button
                          type="button"
                          key={id}
                          className={"glass browse-tools " + color}
                          aria-label={files.length ? label : "Open " + label}
                          aria-haspopup={showChoice ? "dialog" : undefined}
                          onClick={() => {
                            if (!showChoice)
                              return choose(
                                id,
                                preset ? [preset.item] : undefined,
                              );
                            openQuick(preset.item);
                          }}
                          disabled={!!busy}
                        >
                          <Icon size={17} aria-hidden="true" />
                          {label.replace(/ formats$/, "")}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  className="glass browse-tools"
                  onClick={() => {
                    setSelectedCategories([]);
                    setAllSearch("");
                    openAllTools();
                  }}
                  disabled={!!busy}
                >
                  View all tools <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
              {repeatButton}
              {homeMergeOrder.length > 0 && (
                <div id="home-merge-order" className="quick-pdf-order">
                  <strong>Merge order</strong>
                  <ol aria-label="Merge order before download">
                    {homeMergeOrder.map((file, i) => (
                      <li key={i}>
                        <span>{i + 1}.</span> {file.name}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {homeImageNotes.length > 0 && (
                <p id="home-image-notes" className="quick-image-note">
                  {homeImageNotes.map((note, index) => (
                    <span key={note} id={"home-image-note-" + index}>
                      {note}{" "}
                    </span>
                  ))}
                </p>
              )}
              {quickReceipt?.inputs === files && !quickReceipt.plan && (
                <div className="glass quick-receipt" role="status">
                  <Check size={16} aria-hidden="true" />
                  {quickReceipt.text}
                  <button
                    aria-label="Dismiss download confirmation"
                    onClick={() => setQuickReceipt(undefined)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {inStudio && workflowCard}
      {agentOpen && origin && (
        <AgentWorkspace
          origin={origin}
          preferred={suites.priority}
          composer={promptComposer}
          steps={steps}
          files={files}
          chat={chat}
          busy={busy}
          results={workflow === "results" ? results : []}
          undo={past.length ? () => rewind(false) : undefined}
          redo={future.length ? () => rewind(true) : undefined}
          onAsk={(request) => void ask(request)}
          onCloud={
            plannerURL && problem && query.trim() && query.length <= 2000
              ? () => void ask(query, false, true)
              : undefined
          }
          recovery={
            retry
              ? {
                  label: retry.label,
                  apply: () => applyEdit(retry.fix, summary(steps, retry.fix)),
                }
              : undefined
          }
          onUpdate={applyEdit}
          onSave={
            bookmarked ? undefined : () => saveBookmark(planName(steps), steps)
          }
          onZip={() => void process(true, true)}
          blocked={!!mismatch}
          source={source}
          issue={problem || (message ? { reason: message } : null)}
          onConfirm={(suggestion) => {
            if (problem?.proposal) {
              const { steps: proposed, source: proposedSource } =
                problem.proposal;
              const issue = conflict(files, proposed);
              if (issue) {
                setProblem({ reason: issue.reason });
                return;
              }
              applyEdit(proposed, summary(steps, proposed));
              A(proposedSource);
              Q("");
            } else {
              Q(suggestion);
              void ask(suggestion, true);
            }
          }}
          onRevise={() => {
            setProblem(null);
            M("");
            const input = appRef.current?.querySelector<HTMLInputElement>(
              ".request-rail input",
            );
            input?.focus();
            input?.select();
          }}
        >
          {workflowCard}
        </AgentWorkspace>
      )}
      {!panel && (
        <div
          inert={!!workflow}
          ref={gridRef}
          data-view-entrance
          className="directory home-tools"
          aria-label="Tools grid"
          tabIndex={0}
        >
          {toolsForHome.map(([category, tools]) => (
            <section className="category" key={category}>
              {selectedCategories.length > 0 && (
                <h2 data-grid-motion={category}>
                  {category} <small>{tools.length}</small>
                </h2>
              )}
              <div className="grid">
                {tools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} choose={choose} />
                ))}
              </div>
            </section>
          ))}
          {!selectedCategories.length && !suite.tools.length && (
            <p className="empty-tools">
              Choose Tool Suites to add tools, or browse All tools.
            </p>
          )}
        </div>
      )}
      {panel === "tools" && !modal && !agentOpen && (
        <section className="all-tools-view" aria-label="All tools">
          <div className="all-tools-header" data-view-entrance>
            <div className="catalog-heading">
              <h1>
                All <span className="highlight">tools</span>
              </h1>
              <span role="status">
                {files.length && !allSearch.trim() && !selectedCategories.length
                  ? `${matchingCount} compatible ${matchingCount === 1 ? "tool" : "tools"}`
                  : allSearch.trim() || selectedCategories.length
                    ? `${matchingCount} matching ${matchingCount === 1 ? "tool" : "tools"}`
                    : `${catalog.length} tools · ${Object.keys(groups).length} categories`}
              </span>
              {startPage.suggest && (
                <div
                  className="start-suggestion"
                  role="group"
                  aria-label="Start page"
                >
                  <strong>Open All tools by default?</strong>
                  <button onClick={() => startPage.choose(true)}>
                    Yes, open All tools
                  </button>
                  <button onClick={() => startPage.choose(false)}>
                    Keep Home
                  </button>
                </div>
              )}
            </div>
            <div className="catalog-panel">
              <div className="catalog-inputs">
                <div className="catalog-search">
                  <Search size={24} aria-hidden="true" />
                  <TextInput
                    ref={searchInput}
                    aria-label="Search all tools"
                    placeholder="Search all tools"
                    value={allSearch}
                    onChange={(event) => changeSearch(event.target.value)}
                  />
                  {allSearch && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        changeSearch("");
                        searchInput.current?.focus();
                      }}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                {upload}
              </div>
              {files.length > 0 && (
                <div
                  className="catalog-files"
                  role="group"
                  aria-label="Selected files"
                >
                  {repeatButton}
                  {files.map((file, index) => (
                    <button
                      key={index}
                      className="glass"
                      title={file.name}
                      aria-label={`Remove ${file.name}`}
                      disabled={!!busy}
                      onClick={() =>
                        composerProps.onFilesChange(
                          files.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <span>{file.name}</span>
                      <X size={15} aria-hidden="true" />
                    </button>
                  ))}
                  {files.length > 1 && (
                    <button
                      disabled={!!busy}
                      onClick={() => composerProps.onFilesChange([])}
                    >
                      Clear files
                    </button>
                  )}
                </div>
              )}
              <CategoryFilters
                selected={selectedCategories}
                select={selectCategory}
                clear={clearCategories}
              />
            </div>
          </div>
          <div className="all-tools-scroll-frame" data-view-entrance>
            <div
              className="all-tools-scroll"
              ref={gridRef}
              onScroll={(event) => {
                event.currentTarget.toggleAttribute(
                  "data-scrolled",
                  event.currentTarget.scrollTop > 1,
                );
              }}
            >
              <div className="directory all-tools-directory">
                {allGroups.map(([category, tools], index) => {
                  const CategoryIcon = categoryIcons[category] ?? FolderOpen;
                  return (
                    <fieldset
                      className="category outlined-category"
                      id={"all-group-" + index}
                      key={category}
                    >
                      <legend data-grid-motion={category}>
                        <CategoryIcon size={17} aria-hidden="true" />
                        <span>{category}</span>
                        <small>{tools.length}</small>
                      </legend>
                      <div className="grid">
                        {tools.map((tool) => (
                          <ToolCard key={tool.id} tool={tool} choose={choose} />
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
                {!allGroups.length && (
                  <p className="empty-tools" data-grid-motion="no-results">
                    {files.length
                      ? "No compatible tools match these filters. Clear the search or filters, or remove a file."
                      : `No tools match “${allSearch}”.`}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
      {panel === "recent" && (
        <Recents
          history={history}
          savedKeys={savedKeys}
          save={(plan) => saveBookmark(planName(plan), plan)}
          clear={() => H([])}
          browse={openAllTools}
          preview={(file) => {
            setPreview(file);
            show("original");
          }}
        />
      )}
      {panel === "settings" && (
        <SettingsPage
          startPage={[startPage.startInTools, startPage.choose]}
          ai={[model, ai[1]]}
          glow={glow}
          status={status}
        />
      )}
      {(panel === "bookmarks" || bookmarkVisible) && (
        <section
          ref={bookmarkPopupRef}
          onPointerEnter={cancelHover}
          onPointerLeave={leaveBookmarks}
          onPointerDown={() => {
            hoverOpened.current = false;
            cancelHover();
          }}
          id="bookmarks-panel"
          role={panel === "bookmarks" ? undefined : "dialog"}
          aria-label="Bookmarks"
          aria-hidden={
            panel !== "bookmarks" && !bookmarkPopup ? true : undefined
          }
          inert={panel !== "bookmarks" && !bookmarkPopup}
          className={
            panel === "bookmarks"
              ? "library-page bookmarks-page"
              : "bookmarks-page bookmarks-popover"
          }
          data-open={bookmarkPopup}
          data-view-entrance={panel === "bookmarks" ? true : undefined}
        >
          <div className="library-title">
            <h1>
              <Bookmark size={23} aria-hidden="true" />{" "}
              <span className="highlight">Bookmarks</span>
            </h1>
            <button
              aria-label="Close bookmarks"
              onClick={() =>
                panel === "bookmarks" ? navigate("") : closeBookmarks()
              }
            >
              <X size={20} />
            </button>
          </div>
          <p>Tools and steps saved in this browser.</p>
          <div className="bookmark-picker">
            <ToolPicker
              onSelect={(id) => saveBookmark(spec(id).label, [step(id)])}
            />
          </div>
          {bookmarks.length ? (
            <ul className="library-list bookmark-list">
              {bookmarks.map((item, index) => (
                <li className="bookmark-row" key={index}>
                  <button
                    className="bookmark-open"
                    onClick={() => openSaved(item.steps)}
                  >
                    <div className="bookmark-art">
                      <PaperArt tool={spec(item.steps[0].id)} />
                    </div>
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {reuseIssue(files, item.steps) ??
                          (item.steps.length === 1
                            ? "Tool · Open and edit"
                            : item.steps.length + " steps · Open and edit")}
                      </small>
                    </span>
                  </button>
                  <button
                    aria-label={`Remove ${item.name}`}
                    onClick={() =>
                      setBookmarks((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="recent-empty">
              <PaperFolder kind="saved" />
              <h2>No bookmarks yet</h2>
              <p>
                Add a tool above or bookmark a set of steps to reuse its steps.
              </p>
            </div>
          )}
        </section>
      )}
      {!workflow &&
        (panel === "" || panel === "tools" || panel === "bookmarks") && (
          <button
            ref={bookmarkTrigger}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") hoverBookmarks();
            }}
            onPointerLeave={leaveBookmarks}
            className="bookmarks-shortcut glass"
            onClick={() => {
              cancelHover();
              const hovering = hoverOpened.current;
              hoverOpened.current = false;
              if (matchMedia("(max-width: 600px)").matches)
                navigate("bookmarks");
              else setBookmarkPopup((open) => hovering || !open);
            }}
            aria-label="Bookmarks"
            aria-expanded={panel === "bookmarks" || bookmarkPopup}
            aria-controls="bookmarks-panel"
          >
            <Bookmark size={17} />
            <span>Bookmarks</span>
            {bookmarks.length > 0 && <small>{bookmarks.length}</small>}
          </button>
        )}
      {!workflow && (panel === "" || panel === "tools") && (
        <div className="drop-hint" aria-hidden="true">
          <Upload size={18} />
          <span>Drag & drop files anywhere</span>
        </div>
      )}
      <div className="workspace-shortcuts" hidden={!!workflow}>
        {location.protocol !== "chrome-extension:" && <SupportLink iconOnly />}
        <button
          className="extension-shortcut glass"
          aria-label="Chrome extension"
          title="Chrome extension"
          disabled={!!busy}
          onClick={() => show("extension")}
        >
          <Puzzle size={17} />
          <span>Chrome extension</span>
        </button>
      </div>
      {editing && <VisualEditor editing={editing} finish={finishVisual} />}
      {!modal && dropTarget}
      <dialog
        className={
          modal === "quick" || modal === "repeat"
            ? "quick-dialog"
            : modal === "extension"
              ? "extension-guide"
              : modal === "privacy"
                ? "device-panel"
                : undefined
        }
        aria-label={
          modal === "repeat"
            ? "Use again"
            : modal === "quick"
              ? "Quick tool options"
              : modal === "extension"
                ? "Chrome extension"
                : modal === "privacy"
                  ? "On-device processing"
                  : undefined
        }
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) show("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) show("");
        }}
      >
        {modal === "repeat" ? (
          <RepeatPlans
            plans={repeats}
            files={files}
            busy={busy}
            message={message}
            close={() => show("")}
            edit={openSaved}
            download={(items) => void process(false, true, items)}
          />
        ) : modal === "quick" ? (
          quickChoice()
        ) : (
          modal && content
        )}
        {modal && dropTarget}
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
