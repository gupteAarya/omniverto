import { workbench } from "./workbench";
import { imageFormatLabel } from "./quick-image";
import { type Step } from "./tools";
import { fileKind, imageEditors } from "./workflow";

// These single-step tools have editable settings and a useful live preview.
// PDF variants and tools whose primary result is an inspection report retain
// their review-first action.
const generators: Record<string, string> = {
  qr: "PNG",
  barcode: "PNG",
  wifi: "PNG",
  vcard: "PNG",
  gradient: "PNG",
  invoice: "PDF",
};

export function studioDownloadLabel(steps: Step[], files: File[]) {
  if (steps.length !== 1) return;
  const { id, p } = steps[0];
  if (["screenshot", "mockup", "mosaic", "beautify"].includes(id))
    return files.length > 1 ? "Download ZIP" : "Download PNG";
  if (id === "folderTree") return "Download TXT";
  if (id === "fileSizes") return "Download CSV";
  if (id === "pdfKeyword") return "Download PDF";
  if (id === "silence")
    return p.mode === "Report" ? "Download CSV" : "Download WAV";
  const tool = workbench.get(id);
  if (tool)
    return files.length > 1
      ? "Download ZIP"
      : "Download " +
          (tool.output === "image"
            ? "PNG"
            : tool.output === "text"
              ? "TXT"
              : tool.output.toUpperCase());
  if (generators[id]) return "Download " + generators[id];
  if (
    !imageEditors.has(id) ||
    !files.every((file) => ["image", "svg"].includes(fileKind(file)))
  )
    return;
  if (files.length > 1 && id !== "combine") return "Download ZIP";
  if (id === "compress" && p.skip === "Keep originals") return "Download";
  return "Download " + imageFormatLabel(p.format || "png");
}
