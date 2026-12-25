import { collection, field as f, number, count, check, pretty } from "./core";
import type { Field, Params } from "../tools";
import type { PDFDocument } from "pdf-lib";
const { tools, add } = collection("PDFs", "business", "pdf", "");
export default tools;
type Modify = (
  doc: PDFDocument,
  p: Params,
  lib: typeof import("pdf-lib"),
) => void | Promise<void>;
async function load(file: File) {
  const lib = await import("pdf-lib"),
    doc = await lib.PDFDocument.load(await file.arrayBuffer(), {
      updateMetadata: false,
    });
  check(
    doc.getPageCount() > 0 && doc.getPageCount() <= 500,
    "Use an unlocked PDF with 1 to 500 pages.",
  );
  return { lib, doc };
}
function edit(
  id: string,
  label: string,
  hint: string,
  fn: Modify,
  fields: Field[] = [],
) {
  add(
    id,
    label,
    hint,
    async (_, p, file) => {
      const { doc, lib } = await load(file);
      await fn(doc, p, lib);
      return doc.save({ useObjectStreams: false });
    },
    fields,
    "pdf",
  );
}
add(
  "pdfPageReport",
  "PDF page size report",
  "List page dimensions in points, crop boxes and rotation.",
  async (_, p, file) =>
    pretty(
      (await load(file)).doc.getPages().map((page, i) => ({
        page: i + 1,
        ...page.getSize(),
        crop: page.getCropBox(),
        rotation: page.getRotation().angle,
      })),
    ),
  [],
  "json",
);
add(
  "pdfProperties",
  "PDF properties viewer",
  "Read standard PDF document information as JSON.",
  async (_, p, file) => {
    const { doc: d } = await load(file);
    return pretty({
      pages: d.getPageCount(),
      title: d.getTitle(),
      author: d.getAuthor(),
      subject: d.getSubject(),
      keywords: d.getKeywords(),
      creator: d.getCreator(),
      producer: d.getProducer(),
      created: d.getCreationDate(),
      modified: d.getModificationDate(),
    });
  },
  [],
  "json",
);
add(
  "pdfFieldList",
  "PDF form field inventory",
  "List field names and types without including filled answers.",
  async (_, p, file) => {
    const { doc, lib } = await load(file);
    return pretty(
      doc
        .getForm()
        .getFields()
        .map((field) => ({
          name: field.getName(),
          required: field.isRequired(),
          type:
            field instanceof lib.PDFTextField
              ? "text"
              : field instanceof lib.PDFCheckBox
                ? "checkbox"
                : field instanceof lib.PDFDropdown
                  ? "dropdown"
                  : field instanceof lib.PDFRadioGroup
                    ? "radio"
                    : field instanceof lib.PDFSignature
                      ? "signature"
                      : "other",
        })),
    );
  },
  [],
  "json",
);
edit(
  "clearPdfInfo",
  "Clear PDF document info",
  "Clear standard descriptive fields only. Other metadata and page content may remain.",
  (d, _, lib) => {
    const ref = d.context.trailerInfo.Info;
    if (ref instanceof lib.PDFRef) d.context.delete(ref);
    delete d.context.trailerInfo.Info;
  },
);
edit(
  "pdfClearForm",
  "Reset PDF form answers",
  "Clear text, checkbox and selection values. Signatures are excluded.",
  (d, _, lib) => {
    for (const field of d.getForm().getFields()) {
      if (field instanceof lib.PDFCheckBox) field.uncheck();
      else if (field instanceof lib.PDFTextField) field.setText("");
      else if (
        field instanceof lib.PDFDropdown ||
        field instanceof lib.PDFRadioGroup ||
        field instanceof lib.PDFOptionList
      )
        field.clear();
    }
  },
);
edit(
  "pdfReadonly",
  "Set PDF fields read-only",
  "Set the read-only flag on form fields. This is an editing preference.",
  (d) => {
    for (const field of d.getForm().getFields()) field.enableReadOnly();
  },
);
edit(
  "pdfBlank",
  "Insert blank PDF pages",
  "Place blank sheets before or after the document.",
  (d, p) => {
    const first = p.side === "Start",
      ref = d.getPage(first ? 0 : d.getPageCount() - 1),
      { width, height } = ref.getSize();
    for (let n = count(p.copies, 50); n; n--)
      d.insertPage(first ? 0 : d.getPageCount(), [width, height]);
  },
  [f("side", "Position", "End", "Start"), f("copies", "Blank pages", 1)],
);
edit(
  "pdfInterleave",
  "Insert note sheets",
  "Insert a matching blank sheet after each page for notes.",
  (d) => {
    const pages = d.getPages();
    for (let i = pages.length - 1; i >= 0; i--) {
      const { width, height } = pages[i].getSize();
      d.insertPage(i + 1, [width, height]);
    }
  },
);
edit(
  "pdfDivider",
  "PDF cover page",
  "Add a title page sized to the first sheet.",
  (d, p) => {
    const { width, height } = d.getPage(0).getSize(),
      page = d.insertPage(0, [width, height]);
    check(p.title.length < 120, "Use a shorter title.");
    page.drawText(p.title, {
      x: width * 0.1,
      y: height * 0.55,
      size: Math.min((width * 0.8) / p.title.length, 36),
    });
  },
  [f("title", "Title", "Project notes")],
);
edit(
  "pdfOutlineFrame",
  "PDF page border",
  "Draw an inset border on every sheet.",
  (d, p, lib) => {
    const pad = number(p.inset, 0, 200);
    for (const page of d.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      check(2 * pad < Math.min(width, height), "Use a smaller inset.");
      page.drawRectangle({
        x: x + pad,
        y: y + pad,
        width: width - pad * 2,
        height: height - pad * 2,
        borderColor: lib.rgb(0.2, 0.2, 0.2),
        borderWidth: 1,
      });
    }
  },
  [f("inset", "Inset in points", 12)],
);
edit(
  "pdfMargins",
  "Expand PDF margins",
  "Enlarge the page boxes without scaling page content.",
  (d, p) => {
    const margin = number(p.margin, 1, 720);
    for (const page of d.getPages()) {
      const { x, y, width, height } = page.getMediaBox();
      page.setMediaBox(
        x - margin,
        y - margin,
        width + 2 * margin,
        height + 2 * margin,
      );
      page.setCropBox(
        x - margin,
        y - margin,
        width + 2 * margin,
        height + 2 * margin,
      );
    }
  },
  [f("margin", "Extra points on each side", 24)],
);
edit(
  "pdfUncrop",
  "Restore PDF crop boxes",
  "Reveal content outside the crop box up to the media box.",
  (d) => {
    for (const page of d.getPages()) {
      const { x, y, width, height } = page.getMediaBox();
      page.setCropBox(x, y, width, height);
    }
  },
);
edit(
  "pdfRuled",
  "Add ruled lines to PDF",
  "Overlay light writing guides at a chosen spacing.",
  (d, p, lib) => {
    const gap = number(p.spacing, 10, 200);
    for (const page of d.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      check(height / gap <= 300, "Choose wider spacing.");
      for (let i = gap; i < height; i += gap)
        page.drawLine({
          start: { x, y: y + i },
          end: { x: x + width, y: y + i },
          color: lib.rgb(0.35, 0.55, 0.8),
          opacity: 0.35,
          thickness: 0.6,
        });
    }
  },
  [f("spacing", "Spacing in points", 24)],
);
edit(
  "pdfPageParity",
  "Odd or even PDF pages",
  "Keep every other page for manual double-sided printing.",
  (d, p) => {
    const keep = p.parity === "Odd" ? 1 : 0;
    check(keep || d.getPageCount() > 1, "No even pages.");
    for (let i = d.getPageCount() - 1; i >= 0; i--)
      if ((i + 1) % 2 !== keep) d.removePage(i);
  },
  [f("parity", "Keep pages", "Odd", "Even")],
);
edit(
  "pdfDuplex",
  "Reorder duplex scans",
  "Interleave front pages with the reversed back stack.",
  async (d) => {
    const n = d.getPageCount();
    check(n % 2 === 0, "Provide an equal number of front and back pages.");
    const all = d.getPages();
    for (let i = n - 1; i >= 0; i--) d.removePage(i);
    for (let i = 0; i < n / 2; i++) {
      d.addPage(all[i]);
      d.addPage(all[n - i - 1]);
    }
  },
);
edit(
  "pdfTabs",
  "PDF section labels",
  "Add a running section title to each page.",
  (d, p) => {
    check(p.section.length < 80, "Use a shorter section title.");
    for (const page of d.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      page.drawText(p.section, {
        x: x + width * 0.06,
        y: y + height * 0.94,
        size: Math.min((width * 0.85) / p.section.length, 12),
      });
    }
  },
  [f("section", "Header", "Reference")],
);
