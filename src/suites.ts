import { flushSync } from "react-dom";
import { useEffect, useState, useLayoutEffect, useMemo } from "react";
import { toolRoute } from "./tool-routes";
import { catalog } from "./tools";
import { groups } from "./directory";
import { allSpecialties as specialties } from "./suite-catalog";
import {
  Layers3,
  CodeXml,
  GraduationCap,
  Clapperboard,
  Aperture,
  BriefcaseBusiness,
} from "lucide-react";
export const themes = {
  general: {
    name: "General",
    Icon: Layers3,
    color: "#ffeb55",
    focus: "#745c00",
    description: "Everyday file essentials across all categories.",
    defaults: "convert compress merge",
  },
  developer: {
    name: "Developer",
    Icon: CodeXml,
    color: "#69e3ca",
    focus: "#006555",
    description: "Prepare web assets, format data and test code.",
    defaults:
      "jsonFormat favicon base64 checksum typeDetect resize compress convert tiles zip",
  },
  student: {
    name: "Student & Applicant",
    Icon: GraduationCap,
    color: "#91cdff",
    focus: "#114e93",
    description: "Prepare application photos, scans and printouts.",
    defaults:
      "examPhoto examSign merge passport compress pdf pdfCompress sign scan text searchable wordPDF",
  },
  creator: {
    name: "Creator",
    Icon: Clapperboard,
    color: "#ffa6cd",
    focus: "#98265a",
    description: "Create posts, thumbnails, clips and captions.",
    defaults:
      "social carousel youtube trim vConvert vSub gif vFrames aFade watermark",
  },
  design: {
    name: "Photography & Design",
    Icon: Aperture,
    color: "#c6b0ff",
    focus: "#543598",
    description: "Develop photos, manage colour and make artwork.",
    defaults:
      "rawPhoto profile palette editor crop resize collage compareImages exif histogram vector dpi",
  },
  business: {
    name: "Business & Office",
    Icon: BriefcaseBusiness,
    color: "#9ab5fa",
    focus: "#263f8b",
    description: "Check documents, review data and issue invoices.",
    defaults:
      "invoice sheetViewer verifyPdf merge split sign pdfCompare wordPDF excelPDF csvExcel fill secureZip",
  },
};
export type Theme = keyof typeof themes;
export const keys = Object.keys(themes) as Theme[];
export type Suite = {
  id: string;
  name: string;
  theme: Theme;
  tools: string[];
  quick: string[];
  pins: string[];
};
const ids = new Set(catalog.map((t) => t.id));
function clean(list: unknown, within = ids) {
  return Array.isArray(list)
    ? [
        ...new Set(
          list.filter(
            (x): x is string => typeof x === "string" && within.has(x),
          ),
        ),
      ]
    : [];
}
export function defaults(id: Theme): Suite {
  const { name, defaults } = themes[id],
    first = clean(defaults.split(" "));
  const tools =
    id === "general"
      ? Object.values(groups).flat()
      : clean([
          ...first,
          ...specialties.filter((t) => t.suite === id).map((t) => t.id),
        ]);
  return { id, name, theme: id, tools, quick: first.slice(0, 3), pins: [] };
}
export function personal(id: string, name: string): Suite {
  return { id, name, theme: "general", tools: [], quick: [], pins: [] };
}
const storage = "omniverto.suites.v1";
type State = { active: string; saved: Suite[] };
export function loadSuites(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(storage) ?? "null");
    const saved: Suite[] = [];
    for (const item of raw?.saved ?? []) {
      if (
        !item ||
        typeof item.id !== "string" ||
        !(keys.includes(item.id) || /^custom-[\w-]+$/.test(item.id)) ||
        !keys.includes(item.theme) ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        saved.some((s) => s.id === item.id)
      )
        continue;
      const tools = clean(item.tools),
        include = new Set(tools);
      saved.push({
        id: item.id,
        name: keys.includes(item.id)
          ? themes[item.id as Theme].name
          : item.name.slice(0, 36),
        theme: item.theme,
        tools,
        quick: clean(item.quick, include).slice(0, 3),
        pins: clean(item.pins, include),
      });
    }
    return {
      active:
        keys.includes(raw?.active) || saved.some((s) => s.id === raw?.active)
          ? raw.active
          : "",
      saved,
    };
  } catch {
    return { active: "", saved: [] };
  }
}
export function useSuites() {
  const web = location.protocol !== "chrome-extension:";
  const [state, set] = useState(() => {
    const stored = loadSuites();
    return web && !stored.active ? { ...stored, active: "general" } : stored;
  });
  const [show, setShow] = useState(
    web
      ? new URLSearchParams(location.search).get("workspace") === "suites"
      : !state.active &&
          !toolRoute(location.pathname) &&
          !new URLSearchParams(location.search).has("tool") &&
          !["extension", "tools", "prompt"].includes(
            new URLSearchParams(location.search).get("workspace") || "",
          ) &&
          !(
            location.protocol === "chrome-extension:" &&
            (location.hash ||
              new URLSearchParams(location.search).has("verto") ||
              new URLSearchParams(location.search).has("tool") ||
              new URLSearchParams(location.search).has("transfer"))
          ),
  );
  // Opening any web workspace establishes General as the default, even when
  // the visitor enters through a direct tool link. Choosing a suite is optional.
  useEffect(() => {
    if (!web || loadSuites().active) return;
    try {
      localStorage.setItem(storage, JSON.stringify(state));
    } catch {
      // General is still available when storage is restricted.
    }
  }, []);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storage) {
        set(loadSuites());
        setShow(false);
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const [failed, warn] = useState(false);
  const all = useMemo(
    () => [
      ...keys.map((id) => state.saved.find((s) => s.id === id) ?? defaults(id)),
      ...state.saved.filter((s) => s.id.startsWith("custom-")),
    ],
    [state.saved],
  );
  const active = all.find((s) => s.id === state.active) ?? all[0];
  const theme = themes[active.theme];
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = active.theme;
    root.style.setProperty("--accent", theme.color);
    root.style.setProperty("--control-focus", theme.focus);
  }, [active.theme, theme]);
  // The extension service worker cannot read the app's localStorage.
  useEffect(() => {
    if (location.protocol === "chrome-extension:")
      void chrome.storage.local.set({
        vertoSuite: {
          id: active.id,
          quick: [...new Set([...active.pins, ...active.quick])],
          name: active.name,
          accent: theme.color,
          focus: theme.focus,
        },
      });
  }, [active, theme]);
  function persist(active: string, saved = state.saved) {
    const next = { active, saved };
    const root = document.documentElement;
    const switching = active !== state.active || saved !== state.saved;
    if (!switching || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShow(false);
      set(next);
    } else if (document.startViewTransition) {
      // Close the picker before capturing the previous workspace.
      flushSync(() => setShow(false));
      root.classList.add("switching-suite");
      const transition = document.startViewTransition(() =>
        flushSync(() => set(next)),
      );
      transition.finished.finally(() =>
        root.classList.remove("switching-suite"),
      );
    } else {
      flushSync(() => {
        setShow(false);
        set(next);
      });
      document
        .querySelectorAll(".home-tools .grid, .home-shortcuts")
        .forEach((el) =>
          el.animate(
            [
              { opacity: 0, translate: "0 10px" },
              { opacity: 1, translate: "0 0" },
            ],
            { duration: 420, easing: "cubic-bezier(.22,.61,.36,1)" },
          ),
        );
    }
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function save(s: Suite) {
    const saved = state.saved.filter((t) => t.id !== s.id);
    const preset = keys.includes(s.id as Theme)
      ? defaults(s.id as Theme)
      : null;
    if (
      !preset ||
      s.theme !== preset.theme ||
      s.pins.length ||
      s.tools.join() !== preset.tools.join() ||
      s.quick.join() !== preset.quick.join()
    )
      saved.push(s);
    persist(s.id, saved);
  }
  function remove(id: string) {
    persist(
      state.active === id ? "general" : state.active || "general",
      state.saved.filter((s) => s.id !== id),
    );
  }
  const order = useMemo(
    () => [
      ...active.pins,
      ...active.tools.filter((id) => !active.pins.includes(id)),
    ],
    [active],
  );
  const priority = useMemo(
    () =>
      active.id === "general" && !state.saved.includes(active)
        ? []
        : [...new Set([...active.pins, ...active.quick, ...order])],
    [active, state.saved, order],
  );
  return {
    active,
    all,
    order,
    priority,
    failed,
    show,
    first: !state.active,
    open: () => setShow(true),
    close: () => (state.active ? setShow(false) : persist("general")),
    select: (id: string) => persist(id),
    remove,
    save,
  };
}
export type Suites = ReturnType<typeof useSuites>;
