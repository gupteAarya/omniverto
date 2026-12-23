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
