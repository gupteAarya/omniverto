import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PDFDocument, PDFName, PDFHexString } from "pdf-lib";

async function signedFixture() {
  const doc = await PDFDocument.create(),
    ctx = doc.context;
  doc.addPage([300, 200]).drawText("Example");
  const signature = ctx.register(
    ctx.obj({
      Type: "Sig",
      Filter: "Adobe.PPKLite",
      SubFilter: "adbe.pkcs7.detached",
      ByteRange: [0, 1111111111, 2222222222, 3333333333],
      Contents: PDFHexString.of("0".repeat(8192)),
    }),
  );
  const field = ctx.register(
    ctx.obj({ FT: "Sig", T: PDFHexString.fromText("Example"), V: signature }),
  );
  doc.catalog.set(PDFName.of("AcroForm"), ctx.obj({ Fields: [field] }));
  const data = Buffer.from(await doc.save({ useObjectStreams: false }));
  const start = data.indexOf("<" + "0".repeat(8192) + ">");
  expect(start).toBeGreaterThan(0);
  const end = start + 8194;
  for (const [i, num] of [start, end, data.length - end].entries()) {
    data.write(
      String(num).padStart(10, " "),
      data.indexOf(String(i + 1).repeat(10)),
    );
  }
  const key = test.info().outputPath("sample.key"),
    cert = test.info().outputPath("sample.pem");
  execFileSync(
    process.env.OPENSSL || "openssl",
    [
      "req",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-x509",
      "-days",
      "1",
      "-subj",
      "/CN=Local Example",
      "-keyout",
      key,
      "-out",
      cert,
    ],
    { stdio: "pipe" },
  );
  const sig = execFileSync(
    process.env.OPENSSL || "openssl",
    [
      "smime",
      "-sign",
      "-binary",
      "-md",
      "sha256",
      "-inkey",
      key,
      "-signer",
      cert,
      "-outform",
      "DER",
    ],
    { input: Buffer.concat([data.subarray(0, start), data.subarray(end)]) },
  );
  expect(sig.length).toBeLessThan(4096);
  data.write(sig.toString("hex"), start + 1);
  return data;
}

test("PDF checks distinguish intact, changed and appended bytes", async ({
  page,
}) => {
  test.skip(
    process.platform === "win32" && !process.env.OPENSSL,
    "Needs OpenSSL",
  );
  const sample = await signedFixture(),
    altered = Buffer.from(sample);
  altered[7] = 0x36; // change a byte in the PDF header
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.getByLabel("Search all tools").fill("PDF signature verification");
  await page.locator("[data-tool=verifyPdf]").click();
  await page.locator("[type=file]").setInputFiles(
    [sample, altered, Buffer.concat([sample, Buffer.from("\n%Appendix")])].map(
      (buffer, i) => ({
        buffer,
        name: i + ".pdf",
        mimeType: "application/pdf",
      }),
    ),
  );
  await page.getByRole("button", { name: "Run tool" }).click();
  const links = page.locator(".output a[download]");
  await expect(links).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const dl = page.waitForEvent("download");
    await links.nth(i).click();
    const report = JSON.parse(readFileSync(await (await dl).path(), "utf8"));
    expect(report.signatures).toHaveLength(1);
    const result = report.signatures[0];
    if (i === 1) expect(result.signatureMatchesSignedBytes).not.toBe(true);
    else
      expect(result).toMatchObject({
        signatureMatchesSignedBytes: true,
        coversCurrentFile: i === 0,
      });
  }
});
