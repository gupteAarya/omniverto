import { activeTab, crop, fullPage, inject, inspect, pick, png } from "./page";
import { colour, eye } from "./utilities";
export type Output = {
  date?: Date;
  pickId?: string;
  fontTab?: import("./page").Tab;
  rows?: string[][];
  text?: string;
  files?: File[];
};
export async function qr(text: string) {
  if (!text.trim()) throw Error("Enter text to encode.");
  const canvas = document.createElement("canvas");
  await (await import("qrcode")).default.toCanvas(canvas, text, { width: 480 });
  return { files: [await png(canvas, "qr-code.png")] };
}
export async function pageAction(
  id: string,
  status: (value: string) => void = () => {},
  src = "",
): Promise<Output> {
  if (id === "colour")
    return { text: colour(await eye()), pickId: crypto.randomUUID() };
  const tab = await activeTab();
  if (id === "pageQR") {
    if (!tab.url?.match(/^https?:\/\//))
      throw Error("Click the toolbar icon on a webpage first.");
    return qr(tab.url);
  }
  if (id === "full") return { files: [await fullPage(tab, status)] };
  if (["selection", "palette", "links", "seo"].includes(id)) {
    const text = await inject(tab, inspect, [id]);
    if (!text && id !== "selection") throw Error("No matches on this page.");
    return { text };
  }
  status(
    id === "table"
      ? "Click inside a table · Esc to cancel"
      : id === "svg"
        ? "Click an inline SVG · Esc to cancel"
        : "Click an element on the page · Esc to cancel",
  );
  if (id === "ruler")
    status("Drag between points or click an element · Esc to cancel");
  const result = await inject(tab, pick, [id, src]);
  if (result.error) throw Error(result.error);
  if (result.rows) {
    const rows = result.rows;
    const csv = (await import("papaparse")).default.unparse(rows, {
      escapeFormulae: true,
    });
    const { workbook } = await import("../workbook");
    return {
      text: rows.map((row) => row.join("\t")).join("\n"),
      rows: rows.slice(0, 8).map((row) => row.slice(0, 6)),
      files: [
        new File([csv], "table.csv", { type: "text/csv" }),
        new File([new Uint8Array(workbook(rows))], "table.xlsx", {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      ],
    };
  }
  if (id === "svg" && result.text) {
    const clean = (await import("dompurify")).default.sanitize(result.text, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["style", "foreignObject"],
    });
    return {
      files: [new File([clean], "artwork.svg", { type: "image/svg+xml" })],
      text: clean,
    };
  }
  if (result.text && id !== "image")
    return { text: result.text, fontTab: id === "font" ? tab : undefined };
  if (id === "image" && !result.image && result.rect) {
    try {
      return { text: result.text, files: [await crop(tab, result.rect)] };
    } catch {
      return { text: result.text };
    }
  }
  const file = result.image
    ? new File([await (await fetch(result.image)).blob()], "image.png", {
        type: "image/png",
      })
    : await crop(tab, result.rect!);
  if (id === "ocr") {
    status("Reading English text…");
    const { extract } = await import("../engine");
    return { text: await (await extract(file, false)).text(), files: [file] };
  }
  if (id === "scan") {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { width, height } = canvas;
    const data = (await import("jsqr")).default(
      ctx.getImageData(0, 0, width, height).data,
      width,
      height,
    );
    if (!data) throw Error("No QR code found. Try a larger image.");
    return { text: data.data, files: [file] };
  }
  return { text: result.text, files: [file] };
}
export async function preview(width: number, height: number) {
  const { url } = await activeTab();
  if (!url?.match(/^https?:\/\//))
    throw Error("Use the toolbar icon on a regular webpage first.");
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 320 ||
    height < 320 ||
    width > 4096 ||
    height > 4096
  )
    throw Error("Choose dimensions between 320 and 4096 pixels.");
  const win = await chrome.windows.create({
    url,
    type: "popup",
    width,
    height,
  });
  if (!win) throw Error("Could not open preview.");
  return {
    text:
      "Opened a " +
      win.width +
      " × " +
      win.height +
      " browser window. Browser borders and available screen space affect the inner size.",
  };
}
