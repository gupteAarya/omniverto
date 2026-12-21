import { useEffect, useState } from "react";
import { inputOrder, type Step } from "./tools";
import { fileKind } from "./workflow";
import { parsePdfPages } from "./pdf-selection";
import { check } from "./image";

export function isPdfExport(id: string, files: File[]) {
  return (
    (id === "merge" || id === "split") &&
    files.every((file) => fileKind(file) === "pdf")
  );
}

type PdfInfo = { file: File; pages: number };
type PdfBatch = { loading: boolean; documents: PdfInfo[]; error?: string };

// Cache counts only, so changing the selection or opening an editor does not
// parse the same file repeatedly. The File references remain session-local.
const pageCounts = new WeakMap<File, Promise<number>>();
export function pdfPageCount(file: File) {
  let count = pageCounts.get(file);
  if (!count) {
    count = (async () => {
      try {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(await file.arrayBuffer(), {
          updateMetadata: false,
        });
        const pages = doc.getPageCount();
        if (!pages) throw Error("Empty PDF");
        return pages;
      } catch {
        throw Error(
          "Cannot read " + file.name + ". Choose a valid, unlocked PDF.",
        );
      }
    })();
    pageCounts.set(file, count);
  }
  return count;
}

export async function inspectPdfBatch(files: File[]): Promise<PdfInfo[]> {
  check(
    files.length <= 200 &&
      files.reduce((sum, file) => sum + file.size, 0) <= 100000000,
    "Limit batches to 100 MB and 200 files.",
  );
  const documents: PdfInfo[] = [];
  for (const file of files)
    documents.push({ file, pages: await pdfPageCount(file) });
  return documents;
}

export function usePdfBatch(files: File[], enabled = true): PdfBatch {
  const [result, setResult] = useState<{
    files: File[];
    documents: PdfInfo[];
    error?: string;
  }>();
  useEffect(() => {
    if (!enabled || !files.length) return;
    let live = true;
    inspectPdfBatch(files).then(
      (documents) => {
        if (live) setResult({ files, documents });
      },
      (error) => {
        if (live) setResult({ files, documents: [], error: error.message });
      },
    );
    return () => {
      live = false;
    };
  }, [files, enabled]);
  if (!enabled || !files.length) return { loading: false, documents: [] };
  if (result?.files !== files) return { loading: true, documents: [] };
  return { loading: false, documents: result.documents, error: result.error };
}

export type PdfExportPlan = {
  title: string;
  detail: string;
  label: string;
  count: number;
  pages: number;
  order: PdfInfo[];
  selections: number[][];
};

export function pdfExportPlan(item: Step, documents: PdfInfo[]): PdfExportPlan {
  if (item.id === "merge") {
    check(documents.length >= 2, "Add at least two PDFs to merge.");
    const order = inputOrder(item.p.inputOrder, documents.length);
    check(order, "Reset or choose the file order for this batch.");
    const sorted = order.map((index) => documents[index]);
    const pages = sorted.reduce((sum, doc) => sum + doc.pages, 0);
    return {
      title: "Merge " + sorted.length + " PDFs",
      detail: pages + (pages === 1 ? " page" : " pages") + " · PDF",
      label: "Download merged PDF",
      count: 1,
      pages,
      order: sorted,
      selections: [],
    };
  }
  check(documents.length, "Add a PDF to split.");
  const selections = documents.map((doc) => {
    check(
      doc.pages <= 200,
      "Split up to 200 pages at a time. " +
        doc.file.name +
        " has " +
        doc.pages +
        " pages.",
    );
    return parsePdfPages(item.p.pages, doc.pages);
  });
  const count = selections.reduce((sum, pages) => sum + pages.length, 0);
  const label = count > 1 ? "Download ZIP" : "Download PDF";
  return {
    title: "Split PDF",
    detail:
      (item.p.pages === "all" ? "All " : "") +
      count +
      (count === 1 ? " page · PDF" : " pages · ZIP"),
    label,
    count,
    pages: count,
    order: documents,
    selections,
  };
}

export function pdfPlanState(
  item: Step,
  batch: PdfBatch,
): { plan?: PdfExportPlan; issue?: string } {
  if (batch.loading) return {};
  if (batch.error) return { issue: batch.error };
  try {
    return { plan: pdfExportPlan(item, batch.documents) };
  } catch (error) {
    return { issue: error instanceof Error ? error.message : String(error) };
  }
}

export async function verifyPdfExport(
  item: Step,
  outputs: File[],
  plan: PdfExportPlan,
) {
  check(
    outputs.length === plan.count,
    "PDF output count did not match the selected pages.",
  );
  for (const file of outputs) {
    const count = await pdfPageCount(file);
    check(
      count === (item.id === "merge" ? plan.pages : 1),
      "PDF output page count did not match the selection.",
    );
  }
  return item.id === "merge"
    ? "Downloaded · " + plan.pages + " pages in order · verified"
    : "Downloaded · " +
        plan.count +
        (plan.count === 1 ? " selected page" : " selected pages (ZIP)") +
        " · verified";
}
