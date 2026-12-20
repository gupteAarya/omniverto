import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { catalog, spec } from "./src/tools";
import { groups } from "./src/directory";
import { pageInfo, toolPath } from "./src/tool-routes";

function list(ids) {
  return h(
    "ul",
    null,
    ...ids.map((id) =>
      h(
        "li",
        { key: id },
        h("a", { href: toolPath(id) }, spec(id).label),
        " — ",
        spec(id).description,
      ),
    ),
  );
}

function content(id) {
  if (!id)
    return h(
      "main",
      null,
      h("h1", null, "All tools"),
      ...Object.entries(groups).map(([name, ids]) =>
        h("section", { key: name }, h("h2", null, name), list(ids)),
      ),
    );
  const { label, description, hint, fields } = spec(id);
  const group = Object.values(groups).find((ids) => ids.includes(id));
  const index = group.indexOf(id);
  const related = [...group.slice(index + 1), ...group.slice(0, index)].slice(
    0,
    4,
  );
  return h(
    "main",
    null,
    h("a", { href: "tools/" }, "All tools"),
    h("h1", null, label),
    h("p", null, description),
    hint && h("p", null, hint.replace(description, "").trim()),
    fields.length > 0 &&
      h(
        "section",
        null,
        h("h2", null, "Settings"),
        h(
          "ul",
          null,
          ...fields.map(([key, name, , choices]) =>
            h(
              "li",
              { key },
              name,
              choices?.length ? " — " + choices.join(", ") : "",
            ),
          ),
        ),
      ),
    h("h2", null, "Related tools"),
    list(related),
  );
}

// Avoid a flash of the directory on a fast connection. If loading takes
// longer, the real links and settings remain usable without the app bundle.
const entryStyle = `<style>
  .tool-entry {font: 1rem/1.5 system-ui; color: #15161b; background: linear-gradient(115deg,#eef5ff,#fff,#fff3fa); min-height: 100vh}
  .tool-entry main {display: block; max-width: 64rem; margin: auto; padding: 2rem}
  .tool-entry h1 {letter-spacing: -.04em; text-align: left; font-size: clamp(2rem,5vw,3rem); margin: 1rem 0}
  .tool-entry h2 {font-size: 1.25rem; margin: 1.25rem 0 .5rem}
  .tool-entry ul {list-style: none; padding: 0}
  .tool-entry li {padding: .5rem 0; color: #394056}
  .tool-entry a {color: #15161b; font-weight: 650; text-decoration: underline; text-decoration-color: #e7b600; text-underline-offset: .2em}
  @media (scripting: enabled) {
    .tool-entry main {animation: show-directory 0s .45s backwards}
    @keyframes show-directory {from {visibility: hidden}}
  }
</style>`;

// Each static entry uses the exact same scripts as the workspace. The catalogue
// stays readable before React loads and when scripting is disabled.
export function writeToolPages(dir, site) {
  const template = readFileSync(join(dir, "index.html"), "utf8");
  const root = site && new URL(site.replace(/\/?$/, "/"));
  if (
    root &&
    (!/^https?:$/.test(root.protocol) ||
      root.search ||
      root.hash ||
      root.username ||
      root.password)
  )
    throw Error("VITE_SITE_URL must be the public HTTP(S) base URL");
  const urls = [""];
  for (const id of [undefined, ...catalog.map((t) => t.id)]) {
    const path = id ? toolPath(id) : "tools/";
    urls.push(path);
    const { title, description } = pageInfo(id);
    const head = [
      h("base", { href: id ? "../../" : "../" }),
      h("title", null, title),
      h("meta", { name: "description", content: description }),
      h("link", {
        rel: "canonical",
        href: root ? new URL(path, root).href : path,
      }),
    ]
      .map((renderElement) => render(renderElement))
      .join("\n    ");
    const html = template
      .replace(/<title>.*?<\/title>|<meta name="description"[^>]*>/g, "")
      .replace(
        '<meta charset="UTF-8" />',
        (charset) => charset + "\n    " + head + entryStyle,
      )
      .replace(
        '<div id="root"></div>',
        () =>
          '<div id="root"><div class="tool-entry">' +
          render(content(id)) +
          "<noscript>Enable JavaScript to run tools in your browser.</noscript></div></div>",
      );
    mkdirSync(join(dir, path), { recursive: true });
    writeFileSync(join(dir, path, "index.html"), html);
  }
  if (root) {
    const entries = urls.map(
      (path) =>
        "<url><loc>" +
        new URL(path, root).href.replaceAll("&", "&amp;") +
        "</loc></url>",
    );
    writeFileSync(
      join(dir, "sitemap.xml"),
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        entries.join("\n") +
        "\n</urlset>\n",
    );
  }
}
