import images from "./images";
import pdf from "./pdf";
import design from "./design";
import text from "./text";
import developer from "./developer";
import data from "./data";
import calculators from "./calculators";
import { check } from "./core";
import type { Params } from "../tools";
export const operations = [
  ...text,
  ...developer,
  ...data,
  ...calculators,
  ...design,
  ...images,
  ...pdf,
];
export const workbench = new Map(operations.map((t) => [t.id, t]));
const mime: Record<string, string> = {
  text: "text/plain",
  svg: "image/svg+xml",
  ts: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  json: "application/json",
  html: "text/html",
  css: "text/css",
  xml: "application/xml",
  vtt: "text/vtt",
  ndjson: "application/x-ndjson",
  image: "image/png",
  pdf: "application/pdf",
};
export async function processOperation(
  id: string,
  files: File[],
  p: Params,
  report: (i: number, file: File) => void,
) {
  const t = workbench.get(id)!;
  const results: File[] = [];
  for (const [index, file] of files.entries()) {
    report(index, file);
    const textual = !!t.sample;
    if (textual) check(file.size <= 512000, "Use a text file up to 512 KB.");
    const input = textual ? await file.text() : "";
    if (textual) check(input.trim(), "Paste text or choose a nonempty file.");
    const result = await t.transform(input, p, file);
    if (typeof result === "string")
      check(result.length <= 8000000, "Result too large. Try a shorter input.");
    const ext =
      ({ text: "txt", image: "png" } as Record<string, string>)[t.output] ||
      t.output;
    const name = file.name.replace(/\.[^.]*$/, "") + "-" + id + "." + ext;
    results.push(
      new File(
        [result instanceof Uint8Array ? new Uint8Array(result) : result],
        name,
        { type: mime[t.output] },
      ),
    );
  }
  return results;
}
