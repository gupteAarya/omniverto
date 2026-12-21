import { useEffectEvent, useLayoutEffect } from "react";
import { catalog, searchTools } from "./tools";
import { pageInfo, pageTitle, toolPath, toolRoute } from "./tool-routes";

const web = location.protocol !== "chrome-extension:";
const entryParams = new URLSearchParams(location.search);
const legacyId = entryParams.get("tool");
const initialRoute = web ? toolRoute(location.pathname) : undefined;
export const initialTool = web
  ? (initialRoute?.id ?? catalog.find((t) => t.id === legacyId)?.id)
  : undefined;
export const startsInDirectory = !!initialRoute || !!initialTool;
// A landing search can also launch an existing multi-step catalogue result.
const presetMatches =
  initialRoute && !initialRoute.id && entryParams.get("open") === "1"
    ? searchTools(
        catalog.map(({ id }) => id),
        (entryParams.get("q") ?? "").slice(0, 200),
      )
    : [];
export const initialPreset =
  presetMatches.length === 1 ? presetMatches[0].preset?.() : undefined;

const home = {
  description:
    "Convert, compress and edit files in your browser. Use individual tools or tell Verto what you want to do. No account required.",
};

export function useToolNavigation(
  panel: string,
  id: string | undefined,
  onHistory: (id?: string) => void,
) {
  useLayoutEffect(() => {
    const directory = panel === "tools";
    const info =
      id || directory
        ? pageInfo(id)
        : {
            ...home,
            title: pageTitle(
              (
                {
                  recent: "Recents",
                  settings: "Settings",
                  bookmarks: "Bookmarks",
                } as Record<string, string>
              )[panel] ?? "File workspace",
            ),
          };
    document.title = info.title;
    if (!web) return;
    const path = id ? toolPath(id) : directory ? "tools/" : "";
    const url = new URL(path, document.baseURI);
    const current = toolRoute(location.pathname);
    const params = new URLSearchParams(location.search);
    const legacy = params.has("tool");
    // Only a tool opened from the grid adds a history entry. Keep files,
    // filters, instructions and editor settings out of URLs and history state.
    if (id && !current?.id && !legacy)
      history.pushState({ fromGrid: true }, "", url);
    // Ordinary menu switches at the root must still respect the user's
    // preferred start page on reload. An explicit directory link is different.
    else if (legacy || (current && location.pathname !== url.pathname))
      history.replaceState(null, "", path ? url : new URL("?workspace", url));
    else if (current && !current.id && params.has("open")) {
      params.delete("open");
      url.search = params.toString();
      history.replaceState(null, "", url);
    } else if (!current && params.get("workspace") === "tools") {
      if (params.has("q")) url.searchParams.set("q", params.get("q")!);
      history.replaceState(null, "", url);
    } else if (
      !current &&
      ["suites", "prompt", "extension"].includes(params.get("workspace") ?? "")
    ) {
      // Consume a landing-page action once. A subsequent reload should use
      // the saved start page without reopening a picker or replaying a prompt.
      history.replaceState(null, "", new URL("?workspace", document.baseURI));
    }
    const { description } = info;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", description);
    const canonical =
      document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ??
      document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = new URL(
      path,
      import.meta.env.VITE_SITE_URL?.replace(/\/?$/, "/") || document.baseURI,
    ).href;
    if (!canonical.isConnected) document.head.append(canonical);
  }, [panel, id]);

  const restore = useEffectEvent(() => {
    onHistory(toolRoute(location.pathname)?.id);
  });
  useLayoutEffect(() => {
    if (!web) return;
    // A reload starts a new workspace, even if the browser retained the marker.
    if (history.state?.fromGrid) history.replaceState(null, "");
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
}
