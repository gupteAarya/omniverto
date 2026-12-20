import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FileUp, ListChecks } from "lucide-react";
import { catalog } from "./src/tools";
import { tools } from "./src/extension/catalog";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  statSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { zipSync } from "fflate";
import { writeToolPages } from "./tool-pages";
import { build } from "vite";
mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  ...readdirSync("node_modules/tesseract.js-core")
    .filter((x) => x.endsWith("lstm.wasm.js"))
    .map((x) => "tesseract.js-core/" + x),
])
  copyFileSync("node_modules/" + path, "public/ocr/" + path.split("/").pop());
const options = {
  rollupOptions: { input: ["index.html", "panel.html"] },
  chunkSizeWarningLimit: 1600,
};
let site;
const archive = "omniverto-chrome.zip";
export default {
  base: "./",
  optimizeDeps: { exclude: ["@ffmpeg/ffmpeg", "libraw-wasm"] },
  build: options,
  plugins: [
    {
      name: "omniverto-tool-pages",
      configResolved(config) {
        site = config.env.VITE_SITE_URL;
      },
      writeBundle({ dir }) {
        writeToolPages(dir, site);
      },
    },
    {
      name: "omniverto-extension",
      writeBundle({ dir }) {
        writeFileSync(join(dir, archive), packageExtension(dir));
      },
      configureServer(server) {
        let pending;
        server.middlewares.use("/" + archive, async (req, res, next) => {
          if (req.method !== "GET") return next();
          try {
            pending ??= devArchive().finally(() => {
              pending = undefined;
            });
            const bytes = await pending;
            res.writeHead(200, {
              "Content-Type": "application/zip",
              "Content-Disposition": 'attachment; filename="' + archive + '"',
              "Cache-Control": "no-store",
            });
            res.end(bytes);
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
};

async function devArchive() {
  const folder = mkdtempSync(join(tmpdir(), "omniverto-"));
  try {
    await build({
      configFile: false,
      base: "./",
      build: { ...options, outDir: folder },
      logLevel: "error",
    });
    return packageExtension(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// Package the built app, including its local OCR and media engines. Only ship
// the extension entry points and their assets, never a previous ZIP or sources.
function packageExtension(folder) {
  copyFileSync("LICENSE", join(folder, "LICENSE"));
  // Reuse each tool's actual icon in the isolated launcher.
  const icon = (Icon) =>
    "data:image/svg+xml;base64," +
    Buffer.from(
      renderToStaticMarkup(
        createElement(Icon, { size: 20, color: "#252739", strokeWidth: 1.8 }),
      ),
    ).toString("base64");
  const items = [
    ["smart", "Smart Upload", "Form", icon(FileUp), 0],
    ...tools.map(([id, label, Icon, group]) => [
      id,
      label,
      "Browser",
      icon(Icon),
      group + 1,
    ]),
    ...catalog.map(({ id, label, Icon, color }) => [
      id,
      label,
      "File",
      icon(Icon),
      ["blue", "purple", "orange", "green", "red", "teal"].indexOf(color) + 1,
    ]),
    ["ask", "Create steps with Verto", "Plan", icon(ListChecks), 0],
  ];
  writeFileSync(join(folder, "verto.json"), JSON.stringify(items));
  const entries = {};
  function collect(name) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      for (const child of readdirSync(path))
        if (!child.startsWith(".")) collect(name + "/" + child);
    } else entries[name] = readFileSync(path);
  }
  for (const item of [
    "assets",
    "ocr",
    "extension.js",
    "verto.json",
    "index.html",
    "panel.html",
    "manifest.json",
    "omniverto.svg",
    "favicon.svg",
    "LICENSE",
    "inter-license.txt",
    ...Object.values(
      JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")).icons,
    ),
  ])
    collect(item);
  return zipSync(entries, { level: 1 });
}
