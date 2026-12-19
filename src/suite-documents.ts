import {
  PDFDocument,
  PDFSignature,
  PDFName,
  PDFDict,
  PDFArray,
  PDFNumber,
  PDFHexString,
} from "pdf-lib";
import { check, read, num, canvas, encode } from "./image";
import { extract, unzip } from "./engine";
import { output, json, stem, join } from "./export-helpers";
import { fileKind } from "./workflow";
import type { Params } from "./tools";

export async function sheetRows(f: File, number: string) {
  if (fileKind(f) === "csv") {
    check(f.size <= 10000000, "Use a CSV up to 10 MB.");
    const parsed = (await import("papaparse")).default.parse<string[]>(
      await f.text(),
      { skipEmptyLines: true },
    );
    check(
      parsed.data.length &&
        !parsed.errors.some((e) => e.code !== "UndetectableDelimiter"),
      "Check your CSV rows.",
    );
    return parsed.data;
  }
  await unzip(f);
  const book = await (await import("read-excel-file/browser")).default(f);
  const sheet = book[num(number, 1, book.length) - 1];
  return sheet.data.map((row) =>
    row.map((x) => (x instanceof Date ? x.toISOString() : String(x ?? ""))),
  );
}

export async function compareText(f: File) {
  if (fileKind(f) === "pdf") return (await extract(f, true)).text();
  if (fileKind(f) === "docx") {
    const part = (await unzip(f)).find((x) => x.name === "document.xml");
    check(part, "Choose a Word document.");
    const doc = new DOMParser().parseFromString(
      await part.text(),
      "application/xml",
    );
    return Array.from(
      doc.getElementsByTagNameNS("*", "p"),
      (el) => el.textContent,
    ).join("\n");
  }
  check(f.size <= 2000000, "Compare text documents under 2 MB.");
  return f.text();
}
async function arrange(f: File, id: string, p: Params) {
  const { render } = await import("./pdf");
  const pages = await render(f, 1.5);
  const book = id === "booklet",
    count = book ? 2 : num(p.count, 2, 8);
  const cols = count === 2 ? 2 : count === 6 ? 3 : count === 8 ? 4 : 2,
    rows = count / cols;
  const landscape = cols > rows,
    w = landscape ? 842 : 595,
    h = landscape ? 595 : 842;
  const doc = await PDFDocument.create(),
    total = Math.ceil(pages.length / (book ? 4 : count)) * (book ? 4 : count);
  for (let start = 0; start < total; start += count) {
    const sheet = doc.addPage([w, h]),
      i = start / 2;
    for (let j = 0; j < count; j++) {
      const index = book ? ((j + i) % 2 ? i : total - i - 1) : start + j;
      const src = pages[index];
      if (!src) continue;
      const ratio = Math.min((w / cols - 12) / src.w, (h / rows - 12) / src.h);
      const width = src.w * ratio,
        height = src.h * ratio;
      sheet.drawImage(
        await doc.embedPng(await (await encode(src.ctx!)).arrayBuffer()),
        {
          width,
          height,
          x: (((j % cols) + 0.5) * w) / cols - width / 2,
          y: h - ((Math.floor(j / cols) + 0.5) * h) / rows - height / 2,
        },
      );
    }
  }
  return output(
    await doc.save(),
    stem(f) + "-" + id + ".pdf",
    "application/pdf",
  );
}
async function invoice(p: Params) {
  const rows = p.items
    .trim()
    .split(/\r?\n/)
    .map((row, i) => {
      const [desc, q, price, ...extra] = row.split("|").map((x) => x.trim());
      check(
        desc &&
          desc.length <= 45 &&
          /^\d{1,5}$/.test(q) &&
          +q > 0 &&
          /^\d{1,8}(?:\.\d{1,2})?$/.test(price) &&
          !extra.length,
        "Item " +
          (i + 1) +
          " needs a description (up to 45 letters), quantity and price separated with |.",
      );
      return {
        desc,
        qty: q,
        unit: Math.round(+price * 100),
        amount: Math.round(+price * 100) * Number(q),
      };
    });
  check(rows.length <= 17, "Use up to 17 items per invoice.");
  const total = rows.reduce((sum, row) => sum + row.amount, 0),
    tax = Math.round((total * Number(p.tax)) / 100);
  check(
    Number.isFinite(tax) && Number(p.tax) >= 0 && Number(p.tax) <= 100,
    "Tax must be between 0 and 100%.",
  );
  check(
    Number.isSafeInteger(total + tax),
    "The invoice total is too large. Reduce the amounts.",
  );
  const money = (cents: number) => p.currency + " " + (cents / 100).toFixed(2);
  // Use canvas text so names and descriptions can use the device's full font set.
  const c = canvas(1190, 1684);
  c.scale(2, 2);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 595, 842);
  function text(
    value: string,
    x: number,
    y: number,
    size = 12,
    bold = false,
    right = false,
    width = 240,
  ) {
    c.fillStyle = "#1d2947";
    c.font = (bold ? "bold " : "") + size + "px sans-serif";
    c.textAlign = right ? "right" : "left";
    c.fillText(value, x, y, width);
  }
  text("Invoice", 36, 68, 36, true);
  text("#" + p.number, 556, 50, 16, true, true);
  text(p.date, 556, 72, 12, false, true);
  text("FROM", 36, 124, 10, true);
  text(p.seller, 36, 150, 16);
  text("BILL TO", 320, 124, 10, true);
  text(p.buyer, 320, 150, 16);
  c.fillStyle = "#e6edff";
  c.fillRect(30, 185, 535, 34);
  text("Item", 38, 207, 12, true);
  text("Qty", 305, 207, 12, true, true);
  text("Price", 418, 207, 12, true, true);
  text("Amount", 556, 207, 12, true, true);
  rows.forEach((item, i) => {
    const y = 244 + 26 * i;
    text(item.desc, 38, y, 12, false, false, 216);
    text(item.qty, 305, y, 12, false, true);
    text(money(item.unit), 418, y, 12, false, true, 102);
    text(money(item.amount), 556, y, 12, false, true, 130);
  });
  c.fillStyle = "#e6edff";
  c.fillRect(30, 685, 535, 2);
  text("Subtotal", 320, 714);
  text(money(total), 556, 714, 12, false, true, 143);
  text("Tax (" + p.tax + "%)", 320, 738);
  text(money(tax), 556, 738, 12, false, true, 143);
  text("Total", 320, 778, 18, true);
  text(money(total + tax), 556, 778, 18, true, true, 170);
  const doc = await PDFDocument.create();
  doc
    .addPage([595, 842])
    .drawImage(await doc.embedPng(await (await encode(c)).arrayBuffer()), {
      width: 595,
      height: 842,
    });
  return output(await doc.save(), "invoice.pdf", "application/pdf");
}
async function verify(f: File) {
  const bytes = new Uint8Array(await f.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const signatures = [];
  for (const field of doc.getForm().getFields()) {
    if (!(field instanceof PDFSignature)) continue;
    const sig = field.acroField.dict.lookupMaybe(PDFName.of("V"), PDFDict);
    if (!sig) continue;
    const fieldName = field.getName();
    try {
      const sub = sig.lookup(PDFName.of("SubFilter"), PDFName).decodeText();
      check(
        ["adbe.pkcs7.detached", "ETSI.CAdES.detached"].includes(sub),
        "Unsupported signature type.",
      );
      const ranges = sig.lookup(PDFName.of("ByteRange"), PDFArray);
      const [a, b, c, d] = ranges
        .asArray()
        .map((n) => (n instanceof PDFNumber ? n.asNumber() : NaN));
      check(
        ranges.size() === 4 &&
          [a, b, c, d].every(Number.isSafeInteger) &&
          a === 0 &&
          b > 0 &&
          c > b &&
          d > 0 &&
          c + d <= bytes.length,
        "Invalid signed byte ranges.",
      );
      const hex = new TextDecoder().decode(bytes.subarray(b, c));
      const contents = sig.lookup(PDFName.of("Contents"), PDFHexString);
      check(
        /^<[a-f0-9\s]+>$/i.test(hex) &&
          hex.slice(1, -1).replace(/\s/g, "").toUpperCase() ===
            contents.asString().replace(/\s/g, "").toUpperCase(),
        "The omitted bytes differ from the signature.",
      );
      const { ContentInfo, SignedData } = await import("pkijs");
      const parsed = (await import("asn1js")).fromBER(contents.asBytes());
      check(parsed.offset > 0, "Cannot decode signature.");
      const info = new ContentInfo({ schema: parsed.result });
      check(
        info.contentType === "1.2.840.113549.1.7.2",
        "Expected signed CMS data.",
      );
      const cms = new SignedData({ schema: info.content });
      check(
        !cms.encapContentInfo.eContent && cms.signerInfos.length === 1,
        "Expected a single detached signer.",
      );
      const valid = await cms.verify({
        signer: 0,
        data: join(bytes.subarray(0, b), bytes.subarray(c, c + d))
          .buffer as ArrayBuffer,
        checkChain: false,
      });
      signatures.push({
        fieldName,
        signatureMatchesSignedBytes: valid,
        coversCurrentFile: c + d === bytes.length,
        bytesAddedAfterSigning: bytes.length - c - d,
      });
    } catch (e) {
      signatures.push({
        fieldName,
        status: "Could not verify",
        reason: e instanceof Error ? e.message : "Unsupported signature",
      });
    }
  }
  return json(
    {
      scope:
        "Integrity of detached signatures only. Certificate trust, identity, expiry, revocation and later revisions are not verified.",
      status: signatures.length
        ? "See each signature"
        : "No signed AcroForm fields found",
      signatures,
    },
    stem(f) + "-signatures",
  );
}
function qrContent(id: string, p: Params) {
  const escape = (v: string) => v.replace(/([\\;,":])/g, "\\$1");
  if (id === "wifi") {
    check(
      p.security === "Open" || p.password.trim(),
      "Enter the network password.",
    );
    return (
      "WIFI:T:" +
      (p.security === "Open" ? "nopass" : p.security) +
      ";S:" +
      escape(p.ssid) +
      ";P:" +
      (p.security === "Open" ? "" : escape(p.password)) +
      ";;"
    );
  }
  const name = p.name.replace(/([\\;,])/g, "\\$1");
  check(
    p.email.trim() || p.phone.trim(),
    "Add an email address or phone number.",
  );
  check(!/[\r\n]/.test(p.name + p.phone + p.email), "Use one line per field.");
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:" + name + ";;;;",
    "FN:" + name,
    p.phone && "TEL:" + p.phone,
    p.email && "EMAIL:" + p.email,
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\r\n");
}
export async function documents(files: File[], id: string, p: Params) {
  if (id === "invoice") return [await invoice(p)];
  if (id === "wifi" || id === "vcard") {
    const { run } = await import("./engine");
    const [qr] = await run(
      [],
      [{ id: "qr", p: { width: "768", text: qrContent(id, p) } }],
      () => {},
    );
    return [output(qr, id + ".png")];
  }
  if (id === "barcode") {
    check(p.text.length <= 120, "Use at most 120 characters.");
    const c = document.createElement("canvas");
    const bwip = await import("@bwip-js/browser");
    bwip.toCanvas(c, {
      bcid: p.format.toLowerCase().replace(/[ -]/g, ""),
      text: p.text,
      scale: 3,
      height: 16,
      includetext: true,
      padding: 12,
      backgroundcolor: "ffffff",
    });
    return [output(await encode(c.getContext("2d")!), "barcode.png")];
  }
  if (id === "docDiff") {
    check(files.length === 2, "Select two documents to compare.");
    const [a, b] = await Promise.all(files.map(compareText));
    const parts = (await import("diff")).diffWordsWithSpace(a, b, {
      timeout: 4000,
      maxEditLength: 20000,
    });
    check(parts, "Try comparing shorter documents.");
    return [
      output(
        parts
          .map((t) =>
            t.added
              ? "[+ " + t.value + " +]"
              : t.removed
                ? "[- " + t.value + " -]"
                : t.value,
          )
          .join(""),
        "comparison.txt",
        "text/plain",
      ),
    ];
  }
  const results: File[] = [];
  for (const f of files) {
    if (id === "handOCR")
      results.push(
        output(
          await extract(f, fileKind(f) === "pdf", {
            layout: p.layout,
            threshold: num(p.threshold, 0, 255),
          }),
          stem(f) + "-ocr.txt",
        ),
      );
    else if (id === "nup" || id === "booklet")
      results.push(await arrange(f, id, p));
    else if (id === "verifyPdf") results.push(await verify(f));
    else if (id === "sheetViewer") {
      const rows = await sheetRows(f, p.sheet);
      results.push(
        output(
          (await import("papaparse")).default.unparse(rows, {
            escapeFormulae: true,
          }),
          stem(f) + ".csv",
          "text/csv",
        ),
      );
    } else if (id === "barcodeRead") {
      const {
        BinaryBitmap,
        HybridBinarizer,
        RGBLuminanceSource,
        MultiFormatReader,
      } = await import("@zxing/library");
      const c = await read(f),
        { width, height } = c.canvas,
        d = c.getImageData(0, 0, width, height).data;
      const light = new Uint8ClampedArray(width * height);
      for (let i = 0; i < light.length; i++)
        light[i] =
          0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
      try {
        const value = new MultiFormatReader().decode(
          new BinaryBitmap(
            new HybridBinarizer(new RGBLuminanceSource(light, width, height)),
          ),
        );
        results.push(output(value.getText(), stem(f) + ".txt", "text/plain"));
      } catch {
        throw Error("No readable barcode. Try a clearer, straight image.");
      }
    } else throw Error("Unknown document tool.");
  }
  return results;
}
