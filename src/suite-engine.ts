import { layers } from "./screenshots/model";
import { extraIds, shotEditors } from "./extras/catalog";
import { workbench, processOperation } from "./workbench";
import { check } from "./image";
import type { Params } from "./tools";
import type { Specialty } from "./suite-catalog";
import { fileKind, supportsInput } from "./workflow";
import { output } from "./export-helpers";

export async function processSuite(
  files: File[],
  tool: Specialty,
  p: Params,
  report: (i: number, f: File) => void,
) {
  const { id, suite, inputs } = tool;
  if (shotEditors.has(id)) {
    if (id === "mosaic")
      check(
        layers(p).some((l) => l.type === "Redact" || l.type === "Mosaic"),
        "Add a Mosaic or Redact box first.",
      );
    if (id !== "screenshot") check(files.length === 1, "Add one image first.");
    check(
      files.every((f) => supportsInput(id, fileKind(f))),
      "Add a screenshot or a code file.",
    );
    return (await import("./screenshots/render")).renderScreenshot(files, p);
  }
  if (extraIds.has(id))
    return (await import("./extras/process")).extraFiles(files, tool, p);
  if (!inputs.length) files = [];
  if (p.data?.trim()) {
    check(!files.length, "Use pasted text or attached files, one at a time.");
    files = [output(p.data, "pasted.txt", "text/plain")];
  }
  if (inputs.length)
    check(
      files.length && files.every((f) => supportsInput(id, fileKind(f))),
      "Add " + inputs.join(" or ") + " files to " + tool.label + ".",
    );
  if (workbench.has(id)) return processOperation(id, files, p, report);
  if (["vertical", "videoThumb", "videoSheet"].includes(id))
    return (await import("./transcode")).transcode(files, id, p, report);
  if (suite === "business" || ["booklet", "nup", "handOCR"].includes(id))
    return (await import("./suite-documents")).documents(files, id, p);
  if (suite === "developer")
    return (await import("./developer")).develop(files, id, p);
  if (["rawPhoto", "hdr", "profile", "cmyk"].includes(id))
    return (await import("./photography")).photography(files, id, p);
  return (await import("./suite-images")).pictures(files, id, p);
}
