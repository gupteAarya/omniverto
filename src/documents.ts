import type { Params } from "./tools";
import { read, check, num } from "./image";
import { unzip, archive, detect, extract } from "./engine";
import { PDFDocument, StandardFonts } from "pdf-lib";
const file = (bytes: Uint8Array, name: string, type = "application/pdf") =>
  new File([new Uint8Array(bytes)], name, { type });
async function textPDF(groups: string[][]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const charset = new Set(font.getCharacterSet());
  // Render paragraphs with the browser font stack so international text is preserved visually.
  for (const lines of groups) {
    const c = document.createElement("canvas");
    c.width = 1240;
    c.height = 1754;
    const ctx = c.getContext("2d")!;
    let y = 0;
    const runs: { line: string; y: number }[] = [];
    const reset = () => {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#171717";
      ctx.font = "24px sans-serif";
      y = 88;
    };
    const flush = async () => {
      check(pdf.getPageCount() < 100, "Limit output to 100 pages.");
      const page = pdf.addPage([595, 842]);
      if (
        runs.every(({ line }) =>
          Array.from(line).every((ch) => charset.has(ch.codePointAt(0)!)),
        )
      ) {
        for (const r of runs)
          page.drawText(r.line, {
            font,
            size: 11.5,
            x: 31,
            y: 842 - (r.y * 842) / 1754,
          });
      } else {
        const img = await pdf.embedPng(c.toDataURL("image/png"));
        page.drawImage(img, { width: 595, height: 842 });
      }
      runs.length = 0;
      reset();
    };
    reset();
    for (const s of lines) {
      let line = "";
      for (const ch of s) {
        if (ctx.measureText(line + ch).width > 1100) {
          ctx.fillText(line, 64, y);
          runs.push({ line, y });
          line = "";
          y += 37;
          if (y > 1655) await flush();
        }
        line += ch;
      }
      ctx.fillText(line, 64, y);
      runs.push({ line, y });
      y += 37;
      if (y > 1655) await flush();
    }
    if (y > 88 || !pdf.getPageCount()) await flush();
  }
  return pdf.save();
}
async function office(f: File, id: string) {
  const entries = await unzip(f);
  if (id === "excelPDF") {
    const readWorkbook = (await import("read-excel-file/browser")).default;
    const sheets = (await readWorkbook(f)).map((sheet) => {
      check(sheet.data.length <= 3500, "Limit worksheets to 3500 rows.");
      return [
        sheet.sheet,
        ...sheet.data.map((row) =>
          row
            .map((cell) =>
              cell instanceof Date
                ? cell.toISOString().split("T")[0]
                : String(cell ?? ""),
            )
            .join("    |    "),
        ),
      ];
    });
    check(sheets.length, "No worksheets.");
    return textPDF(sheets);
  }
  const parts =
    id === "wordPDF"
      ? entries.filter((e) => e.name === "document.xml")
      : entries
          .filter((e) => /^slide\d+\.xml$/.test(e.name))
          .sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { numeric: true }),
          );
  check(
    parts.length,
    "Choose a valid " + (id === "wordPDF" ? "DOCX" : "PPTX") + " file.",
  );
  const blocks: string[][] = [];
  for (const part of parts) {
    const xml = new DOMParser().parseFromString(
      await part.text(),
      "application/xml",
    );
    check(!xml.querySelector("parsererror"), "Invalid document XML.");
    blocks.push(
      Array.from(xml.getElementsByTagNameNS("*", "p")).map((el) =>
        Array.from(el.getElementsByTagNameNS("*", "t"))
          .map((t) => t.textContent || "")
          .join(""),
      ),
    );
  }
  check(
    blocks.some((b) => b.some((x) => x.trim())),
    "No text found. Image-only documents are unsupported.",
  );
  return textPDF(blocks);
}
export async function extra(files: File[], id: string, p: Params) {
  const out: File[] = [];
  if (id === "organise") {
    const docs = await Promise.all(
        files.map(async (f) => PDFDocument.load(await f.arrayBuffer())),
      ),
      d = await PDFDocument.create();
    for (const ref of p.order.split(",")) {
      check(/^\s*\d+:\d+\s*$/.test(ref), "Use file:page references.");
      const [i, j] = ref.split(":").map(Number);
      check(
        docs[i - 1] && j >= 1 && j <= docs[i - 1].getPageCount(),
        "Invalid file or page reference.",
      );
      const [page] = await d.copyPages(docs[i - 1], [j - 1]);
      d.addPage(page);
    }
    return [file(await d.save(), "organised.pdf")];
  }
  for (const f of files) {
    const name = f.name.replace(/\.[^.]+$/, "");
    if (id === "archive") {
      const { tar, untar } = await import("./tar"),
        items = (await detect(f)) === "zip" ? await unzip(f) : await untar(f);
      out.push(
        p.format === "zip"
          ? await archive(items, name)
          : await tar(items, name),
      );
      continue;
    }
    if (id === "qrRead") {
      const c = await read(f),
        d = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
      const result = (await import("jsqr")).default(d.data, d.width, d.height);
      check(result, "No readable QR code found.");
      out.push(new File([result.data], name + ".txt", { type: "text/plain" }));
      continue;
    }
    if (id === "protect" || id === "unlock") {
      const { PDF } = await import("@libpdf/core"),
        doc = await PDF.load(
          new Uint8Array(await f.arrayBuffer()),
          id === "unlock" ? { credentials: p.password } : {},
        );
      if (id === "unlock") {
        check(
          doc.isEncrypted && doc.isAuthenticated && doc.hasOwnerAccess(),
          "Enter the authorised owner password for an encrypted PDF.",
        );
        doc.removeProtection();
      } else {
        check(
          !doc.isEncrypted,
          "Unlock this PDF with its owner password first.",
        );
        check(
          p.password !== p.openPassword,
          "Choose separate open and owner passwords.",
        );
        doc.setProtection({
          algorithm: "AES-256",
          userPassword: p.openPassword,
          ownerPassword: p.password,
        });
      }
      out.push(file(await doc.save(), name + "-" + id + ".pdf"));
      continue;
    }
    if (id === "pdfEdit") {
      const d = await PDFDocument.load(await f.arrayBuffer()),
        page = d.getPage(num(p.page, 1, d.getPageCount()) - 1);
      page.drawText(p.text, {
        x: num(p.x, 0, Math.floor(page.getWidth())),
        y: num(p.y, 0, Math.floor(page.getHeight())),
        size: 14,
      });
      out.push(file(await d.save(), name + ".pdf"));
      continue;
    }
    if (["wordPDF", "slidesPDF", "excelPDF"].includes(id)) {
      out.push(file(await office(f, id), name + ".pdf"));
      continue;
    }
    if (id === "pdfWord" || id === "pdfExcel") {
      check((await detect(f)) === "pdf", "Choose a PDF.");
      const txt = await (await extract(f, true)).text(),
        rows = txt.split(/\r?\n/);
      if (id === "pdfWord") {
        const { Document, Paragraph, Packer } = await import("docx");
        const blob = await Packer.toBlob(
          new Document({
            sections: [{ children: rows.map((text) => new Paragraph(text)) }],
          }),
        );
        out.push(
          new File([blob], name + ".docx", {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
        );
      } else {
        const { workbook } = await import("./workbook");
        const bytes = workbook(rows.map((row) => row.trim().split(/\t| {2,}/)));
        out.push(
          file(
            new Uint8Array(bytes),
            name + ".xlsx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          ),
        );
      }
    }
  }
  return out;
}
