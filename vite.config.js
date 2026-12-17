import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  ...readdirSync("node_modules/tesseract.js-core")
    .filter((x) => x.endsWith("lstm.wasm.js"))
    .map((x) => "tesseract.js-core/" + x),
])
  copyFileSync("node_modules/" + path, "public/ocr/" + path.split("/").pop());
export default {
  base: "./",
  optimizeDeps: { exclude: ["@ffmpeg/ffmpeg", "libraw-wasm"] },
  build: { chunkSizeWarningLimit: 1600 },
};
