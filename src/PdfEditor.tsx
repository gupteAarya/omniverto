import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  FileText,
  GripVertical,
} from "lucide-react";
import { Picker, TextInput } from "./Controls";
import { formatPdfPages, parsePdfPages } from "./pdf-selection";
import { pdfPlanState, usePdfBatch } from "./quick-pdf";
import { inputOrder, type Params, type Step } from "./tools";
import "./pdf-editor.css";

type Props = { files: File[]; s: Step; update: (patch: Params) => void };

function PdfPageView({ file, page }: { file: File; page: number }) {
  const [view, setView] = useState<{
    file: File;
    page: number;
    url?: string;
    error?: boolean;
  }>();
  useLayoutEffect(() => {
    setView(undefined);
    let live = true;
    let url = "";
    import("./pdf")
      .then(({ pagePreview }) => pagePreview(file, page))
      .then(
        ({ blob }) => {
          if (!live) return;
          url = URL.createObjectURL(blob);
          setView({ file, page, url });
        },
        () => {
          if (live) setView({ file, page, error: true });
        },
      );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, page]);
  const current = view?.file === file && view.page === page ? view : undefined;
  return (
    <div className="pdf-page-view">
      {current?.url ? (
        <img src={current.url} alt={file.name + ", page " + page} />
      ) : (
        <span role="status">
          {current?.error ? "Preview unavailable" : "Rendering page…"}
        </span>
      )}
    </div>
  );
}

function PdfMergeEditor({ files, s, update }: Props) {
  const batch = usePdfBatch(files);
  const [selected, select] = useState(0);
  const [page, setPage] = useState(1);
  const index = Math.min(selected, files.length - 1);
  const order = inputOrder(s.p.inputOrder, files.length);
  const displayedOrder = order ?? files.map((_, index) => index);
  const previousFiles = useRef(files);
  useLayoutEffect(() => {
    const before = previousFiles.current;
    previousFiles.current = files;
    if (before === files || s.p.inputOrder === "Original") return;
    const previousOrder = inputOrder(s.p.inputOrder, before.length);
    if (!previousOrder) return;
    const used = new Set<number>();
    const next: number[] = [];
    for (const oldIndex of previousOrder) {
      const index = files.findIndex(
        (file, i) => file === before[oldIndex] && !used.has(i),
      );
      if (index >= 0) {
        used.add(index);
        next.push(index);
      }
    }
    for (const index of files.keys()) if (!used.has(index)) next.push(index);
    update({
      inputOrder: next.every((index, i) => index === i)
        ? "Original"
        : next.map((index) => index + 1).join(","),
    });
  }, [files, s.p.inputOrder, update]);
  const { plan, issue } = pdfPlanState(s, batch);
  const dragFrom = useRef<number | undefined>(undefined);
  const [dragged, setDragged] = useState<number>();
  function choose(i: number) {
    select(i);
    setPage(1);
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= displayedOrder.length)
      return;
    const next = displayedOrder.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    update({ inputOrder: next.map((i) => i + 1).join(",") });
    choose(item);
  }
  const size = batch.documents[index]?.pages ?? 0;
  const activePage = Math.max(1, Math.min(page, size || 1));
  return (
    <div className="pdf-editor-layout" data-tool-kind="merge">
      <section className="pdf-selection-panel" aria-label="File order">
        <div className="pdf-selection-heading">
          <div>
            <h3>Merge order</h3>
            <p>
              {plan
                ? plan.order.length + " PDFs · " + plan.pages + " pages"
                : "Arrange the files in the order you want."}
            </p>
          </div>
          <button
            type="button"
            className="pill"
            onClick={() => update({ inputOrder: "Original" })}
          >
            Reset order
          </button>
        </div>
        {batch.loading && (
          <p role="status" data-field-error>
            Reading PDF page counts…
          </p>
        )}
        {issue && (
          <p data-field-error role="status">
            {issue}
          </p>
        )}
        <ol className="pdf-merge-list">
          {displayedOrder.map((i, at) => (
            <li
              key={i}
              data-dragging={dragged === at || undefined}
              onDragOver={(event) => {
                if (dragFrom.current !== undefined) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }
              }}
              onDrop={(event) => {
                if (dragFrom.current !== undefined) {
                  event.preventDefault();
                  event.stopPropagation();
                  move(dragFrom.current, at);
                  dragFrom.current = undefined;
                  setDragged(undefined);
                }
              }}
            >
              <span
                className="pdf-drag-grip"
                draggable
                title="Drag to reorder"
                onDragStart={(event) => {
                  dragFrom.current = at;
                  setDragged(at);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData(
                    "application/x-omniverto-order",
                    String(at),
                  );
                }}
                onDragEnd={() => {
                  dragFrom.current = undefined;
                  setDragged(undefined);
                }}
              >
                <GripVertical size={18} aria-hidden="true" />
              </span>
              <span className="pdf-order-number">{at + 1}</span>
              <button
                type="button"
                className="pdf-merge-file"
                aria-pressed={index === i}
                onClick={() => choose(i)}
              >
                <FileText size={22} aria-hidden="true" />
                <span>
                  <strong>{files[i].name}</strong>
                  <small>
                    {batch.documents[i]
                      ? batch.documents[i].pages +
                        (batch.documents[i].pages === 1 ? " page" : " pages")
                      : "PDF"}
                  </small>
                </span>
              </button>
              <div className="pdf-order-actions">
                <button
                  type="button"
                  aria-label={"Move " + files[i].name + " earlier"}
                  disabled={!at}
                  onClick={() => move(at, at - 1)}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  type="button"
                  aria-label={"Move " + files[i].name + " later"}
                  disabled={at === displayedOrder.length - 1}
                  onClick={() => move(at, at + 1)}
                >
                  <ArrowDown size={17} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <small>
          Drag files or use the arrows. The merged PDF follows this sequence.
        </small>
      </section>
      <section className="pdf-preview-panel">
        <strong>{files[index].name}</strong>
        {size > 0 ? (
          <PdfPageView key={index} file={files[index]} page={activePage} />
        ) : (
          <div className="pdf-page-view">
            <span role="status">
              {batch.loading ? "Reading PDF…" : "Preview unavailable"}
            </span>
          </div>
        )}
        {size > 0 && (
          <div className="page-controls">
            <button
              type="button"
              aria-label="Previous page"
              disabled={activePage <= 1}
              onClick={() => setPage(activePage - 1)}
            >
              <ArrowLeft size={17} />
            </button>
            <span>
              Page {activePage} of {size}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={activePage >= size}
              onClick={() => setPage(activePage + 1)}
            >
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

type Thumbnails = {
  file: File;
  start: number;
  end: number;
  urls: Record<number, string>;
  failed: boolean;
};
function usePageThumbnails(file: File, start: number, end: number) {
  const [loaded, setLoaded] = useState<Thumbnails>();
  useLayoutEffect(() => {
    setLoaded(undefined);
    if (end < start) return;
    let live = true;
    const urls: Record<number, string> = {};
    async function render() {
      const { openPdf } = await import("./pdf");
      const task = await openPdf(file);
      try {
        const doc = await task.promise;
        for (let n = start; n <= Math.min(end, doc.numPages) && live; n++) {
          const page = await doc.getPage(n);
          const original = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(1, 168 / Math.max(original.width, original.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve),
          );
          if (!live) break;
          if (blob) urls[n] = URL.createObjectURL(blob);
          setLoaded({ file, start, end, urls: { ...urls }, failed: false });
        }
      } finally {
        await task.destroy();
      }
    }
    void render().catch(() => {
      if (live)
        setLoaded({ file, start, end, urls: { ...urls }, failed: true });
    });
    return () => {
      live = false;
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [file, start, end]);
  return loaded?.file === file && loaded.start === start && loaded.end === end
    ? loaded
    : undefined;
}
const pageWindow = 12;
function PdfSplitEditor({ files, s, update }: Props) {
  const batch = usePdfBatch(files);
  const [source, setSource] = useState(0);
  const [windowStart, setWindowStart] = useState(1);
  const [focused, focus] = useState(1);
  const [preview, setPreview] = useState(
    () => matchMedia("(min-width: 681px)").matches,
  );
  const at = Math.min(source, files.length - 1);
  const common =
    batch.documents.length === files.length
      ? Math.min(...batch.documents.map((doc) => doc.pages))
      : 0;
  const count = common <= 200 ? common : 0;
  const start = Math.max(
    1,
    Math.min(
      windowStart,
      Math.max(1, Math.floor((count - 1) / pageWindow) * pageWindow + 1),
    ),
  );
  const end = Math.min(start + pageWindow - 1, count);
  const thumbnails = usePageThumbnails(files[at], start, end);
  const { plan, issue } = pdfPlanState(s, batch);
  let selected: number[] = [];
  if (count > 0) {
    try {
      selected = parsePdfPages(s.p.pages, count);
    } catch {
      /* The range is shown with its validation message below. */
    }
  }
  const equalCounts = batch.documents.every((doc) => doc.pages === common);
  function toggle(page: number) {
    focus(page);
    const next = selected.includes(page)
      ? selected.filter((n) => n !== page)
      : [...selected, page];
    update({ pages: formatPdfPages(next, equalCounts ? count : -1) });
  }
  return (
    <div className="pdf-editor-layout split-editor" data-tool-kind="split">
      <section className="pdf-selection-panel">
        <div className="pdf-selection-heading">
          <div>
            <h3>Choose pages</h3>
            <p>
              {plan
                ? plan.count +
                  (plan.count === 1 ? " separate PDF" : " separate PDFs · ZIP")
                : "Select the pages to export."}
            </p>
          </div>
        </div>
        {batch.loading && (
          <p role="status" data-field-error>
            Reading PDF page counts…
          </p>
        )}
        {files.length > 1 && (
          <>
            <div className="tool-field">
              <label>
                Document
                <Picker
                  label="Choose file"
                  value={String(at)}
                  onSelect={(value) => {
                    setSource(+value);
                    focus(1);
                  }}
                  options={files.map((file, i) => ({
                    value: String(i),
                    label: file.name,
                  }))}
                />
              </label>
            </div>
            <small>
              A custom range uses page numbers present in every file. All pages
              includes each complete PDF.
            </small>
          </>
        )}
        <div className="tool-field">
          <label>
            Page range
            <TextInput
              aria-label="Pages (all or 1,3-5)"
              value={s.p.pages}
              onChange={(event) => update({ pages: event.target.value })}
              placeholder="1,3-5 or all"
            />
          </label>
        </div>
        <div className="pdf-selection-actions">
          <button
            type="button"
            className="pill"
            onClick={() => update({ pages: "all" })}
          >
            All pages
          </button>
          <button
            type="button"
            className="pill"
            onClick={() => update({ pages: "" })}
          >
            Clear selection
          </button>
          {count > 0 && (
            <span>
              {s.p.pages === "all"
                ? "All pages selected"
                : selected.length + " of " + count + " selected"}
            </span>
          )}
        </div>
        {issue && (
          <p data-field-error role="status">
            {issue}
          </p>
        )}
        {count > 0 && (
          <>
            {thumbnails?.failed && (
              <p role="status">
                Some page previews are unavailable. You can still select their
                page numbers.
              </p>
            )}
            <div
              className="pdf-pages-grid"
              role="group"
              aria-label="Select PDF pages"
            >
              {Array.from({ length: end - start + 1 }, (_, i) => start + i).map(
                (page) => (
                  <button
                    key={page}
                    type="button"
                    aria-label={"Page " + page}
                    aria-pressed={selected.includes(page)}
                    onClick={() => toggle(page)}
                  >
                    <div className="pdf-page-thumbnail">
                      {thumbnails?.urls[page] ? (
                        <img
                          src={thumbnails.urls[page]}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <FileText size={30} aria-hidden="true" />
                      )}
                      <span className="pdf-page-check">
                        {selected.includes(page) && <Check size={15} />}
                      </span>
                    </div>
                    <span>Page {page}</span>
                  </button>
                ),
              )}
            </div>
            <div className="page-controls">
              <button
                type="button"
                aria-label="Previous group of pages"
                disabled={start === 1}
                onClick={() => setWindowStart(Math.max(1, start - pageWindow))}
              >
                <ArrowLeft size={17} />
              </button>
              <span>
                {start}–{end} of {count}
              </span>
              <button
                type="button"
                aria-label="Next group of pages"
                disabled={end >= count}
                onClick={() => setWindowStart(start + pageWindow)}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        )}
      </section>
      <section className="pdf-preview-panel split-preview-panel">
        <div className="pdf-preview-heading">
          <strong>{files[at].name}</strong>
          {count > 0 && (
            <button
              type="button"
              className="pill"
              aria-expanded={preview}
              onClick={() => setPreview(!preview)}
            >
              {preview
                ? "Hide page preview"
                : "Preview page " + Math.min(focused, count)}
            </button>
          )}
        </div>
        {count > 0 && preview && (
          <>
            <PdfPageView file={files[at]} page={Math.min(focused, count)} />
            <small className="pdf-preview-caption">
              Page {Math.min(focused, count)} of{" "}
              {batch.documents[at]?.pages ?? count}
            </small>
          </>
        )}
        <small>
          Each selected page is saved as its own PDF, named with the original
          page number.
        </small>
      </section>
    </div>
  );
}

export function PdfEditor(props: Props) {
  return props.s.id === "merge" ? (
    <PdfMergeEditor {...props} />
  ) : (
    <PdfSplitEditor {...props} />
  );
}
