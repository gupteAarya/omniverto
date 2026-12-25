import { catalog, spec } from "./tools";

// Keep published paths stable when changing a display name.
const slugs: Record<string, string> = {
  resize: "resize-image",
  merge: "merge-pdf",
  pdfCompress: "compress-pdf",
};
const paths = new Map<string, string>();
const ids = new Map<string, string>();
for (const { id, label } of catalog) {
  const slug =
    slugs[id] ??
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  if (!slug || ids.has(slug))
    throw Error("Duplicate or missing tool path for " + id + ": " + slug);
  paths.set(id, "tools/" + slug + "/");
  ids.set(slug, id);
}

export function toolPath(id: string) {
  const path = paths.get(id);
  if (!path) throw Error("No tool path for " + id);
  return path;
}

export function toolRoute(pathname: string) {
  const match = pathname
    .replace(/\/index\.html$/, "/")
    .match(/^(.*\/)tools(?:\/([a-z0-9-]+))?\/?$/);
  if (!match) return;
  return { root: match[1], id: ids.get(match[2]) };
}

export function pageTitle(section: string) {
  return "Omniverto · " + section;
}

export function pageInfo(id?: string) {
  if (!id)
    return {
      title: pageTitle("All tools"),
      description:
        "Browse " +
        catalog.length +
        " tools for files, text, design, data, development and calculations. Choose a tool and work in your browser.",
    };
  const tool = spec(id);
  return {
    title: pageTitle(tool.label),
    description:
      tool.label +
      ". " +
      tool.description +
      " Work in your browser without signing in.",
  };
}
