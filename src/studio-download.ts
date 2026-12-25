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
  if (id === "screenshot") return "Download PNG";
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
