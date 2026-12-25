import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFileSync } from "node:fs";
import { catalog, step } from "../src/tools";
import { run } from "../src/engine";
import { localPlan } from "../src/agent";
import { operations } from "../src/workbench";
import { toolPath } from "../src/tool-routes";
import { conflict, fileKind } from "../src/workflow";
import { defaults, type Theme } from "../src/suites";
test.use({ reducedMotion: "reduce" });
test("each new operation is routable and belongs to its suite", () => {
  expect(catalog.length).toBeGreaterThanOrEqual(400);
  expect(new Set(catalog.map((t) => toolPath(t.id))).size).toBe(catalog.length);
  for (const t of operations) {
    expect(t.Icon, t.label).toBeDefined();
    expect.soft(defaults(t.suite as Theme).tools, t.label).toContain(t.id);
    expect
      .soft(
        localPlan(t.label, []).map((x) => x.id),
        t.label,
      )
      .toEqual([t.id]);
  }
});
for (const group of new Set(
  operations.filter((t) => t.sample).map((t) => t.group),
)) {
  test(
    "executes all " + group + " examples through the shared engine",
    async () => {
      for (const t of operations.filter((t) => t.group === group)) {
        const [out] = await run([], [step(t.id, { data: t.sample })], () => {});
        expect.soft(out.size, t.label).toBeGreaterThan(0);
        expect
          .soft(fileKind(out), t.label)
          .toBe(
            t.output === "ts" || t.output === "ndjson" || t.output === "vtt"
              ? "text"
              : t.output === "tsv"
                ? "csv"
                : t.output,
          );
        if (t.output === "json") JSON.parse(await out.text());
        if (t.output === "svg") expect(await out.text()).toContain("<svg");
      }
    },
  );
}
test("PDF operations export readable documents and reports", async () => {
  const d = await PDFDocument.create();
  for (let i = 0; i < 4; i++)
    d.addPage([200 + i, 300]).drawText("Page " + (i + 1));
  const field = d.getForm().createTextField("Sample");
  field.addToPage(d.getPage(0), { x: 10, y: 10, width: 100, height: 20 });
  field.setText("Ada");
  d.setAuthor("Someone");
  const src = new File([await d.save()], "form.pdf", {
    type: "application/pdf",
  });
  for (const t of operations.filter((t) => t.group === "PDFs")) {
    const [out] = await run([src], [step(t.id)], () => {});
    if (t.output === "json") {
      expect(JSON.parse(await out.text())).toBeTruthy();
      continue;
    }
    const result = await PDFDocument.load(await out.arrayBuffer());
    expect(result.getPageCount(), t.label).toBe(
      (
        {
          pdfInterleave: 8,
          pdfDivider: 5,
          pdfBlank: 5,
          pdfPageParity: 2,
        } as Record<string, number>
      )[t.id] || 4,
    );
    if (t.id === "pdfDuplex")
      expect(result.getPages().map((p) => p.getWidth())).toEqual([
        200, 203, 201, 202,
      ]);
    if (t.id === "pdfReadonly")
      expect(result.getForm().getTextField("Sample").isReadOnly()).toBe(true);
    if (t.id === "pdfClearForm")
      expect(result.getForm().getTextField("Sample").getText()).toBeFalsy();
    if (t.id === "clearPdfInfo") expect(result.getAuthor()).toBeUndefined();
  }
});
test("CSV cleanup preserves quoted cells, chains into grouping and rejects bad input", async () => {
  const steps = [
    step("trimCells", { data: 'Name,Team,Score\n"A, B", Blue,4\nC,Blue,3' }),
    step("csvGroup"),
  ];
  expect(conflict([], steps)).toBeUndefined();
  expect(await (await run([], steps, () => {}))[0].text()).toBe(
    "Team,Sum\nBlue,7",
  );
  expect(await (await run([], [steps[0]], () => {}))[0].text()).toContain(
    '"A, B"',
  );
  await expect(
    run([], [step("csvGroup", { data: "a,b\n1,2,3" })], () => {}),
  ).rejects.toThrow(/same number/);
  await expect(
    run([], [step("jsonPointer", { data: "{}", path: "/missing" })], () => {}),
  ).rejects.toThrow(/Path not found/);
  expect(
    await (
      await run([], [step("unitTemperature", { data: "0\n100" })], () => {})
    )[0].text(),
  ).toBe("32\n212");
  expect(
    await (
      await run(
        [],
        [step("jsonFlatten", { data: '{"a/b":{"c":2}}' })],
        () => {},
      )
    )[0].text(),
  ).toContain('"/a~1b/c": 2');
});
test("pasted data previews, copies and downloads the same result", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/" + toolPath("csvGroup"));
  await page.getByRole("button", { name: "Try an example" }).click();
  const copy = page.getByRole("button", { name: "Copy result" });
  await copy.click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Blue,26");
  await page.screenshot({ path: info.outputPath("group.png") });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  expect(readFileSync(await (await download).path(), "utf8")).toBe(text);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("every new image operation renders and exports a PNG", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.goto("/?workspace");
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 80;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(4, 4, 88, 72);
    ctx.fillStyle = "#123456";
    ctx.fillRect(10, 10, 40, 40);
    return c.toDataURL().split(",")[1];
  });
  for (const t of operations.filter((t) => t.group === "Images")) {
    await page.goto("/" + toolPath(t.id));
    await page.locator("input[type=file]").setInputFiles({
      name: "art.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    });
    await expect(
      page.locator(".compare-wipe img").last(),
      t.label,
    ).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    const bytes = readFileSync(await (await download).path());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    if (t.id === "trimAlpha") expect(bytes.readUInt32BE(16)).toBe(88);
    if (t.id === "tilePattern") expect(bytes.readUInt32BE(16)).toBe(192);
    if (t.id === "duotone")
      await page.screenshot({ path: info.outputPath("duotone.png") });
  }
});

test("text outputs can feed the next compatible step, including TSV and NDJSON", async () => {
  const steps = [
    step("csvTsv", { data: "Team,Score\nBlue,2\nBlue,3" }),
    step("csvGroup"),
  ];
  expect(conflict([], steps)).toBeUndefined();
  expect(await (await run([], steps, () => {}))[0].text()).toBe(
    "Team,Sum\nBlue,5",
  );
  const json = [
    step("jsonLines", { data: '[{"a":1},{"b":2}]' }),
    step("parseNdjson"),
  ];
  expect(conflict([], json)).toBeUndefined();
  expect(JSON.parse(await (await run([], json, () => {}))[0].text())).toEqual([
    { a: 1 },
    { b: 2 },
  ]);
  await expect(
    run(
      [],
      [
        step("csvForward", {
          data:
            "Team,Score\n" + "a".repeat(10000) + ",1\n" + ",2\n".repeat(900),
        }),
      ],
      () => {},
    ),
  ).rejects.toThrow(/Result too large/);
});
test("category navigation reaches the last tools on a small screen", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?workspace");
  for (const pageName of ["home", "catalog"]) {
    const strip = page.locator("." + pageName + "-filters");
    const forward = page.getByRole("button", { name: "Next categories" });
    await expect(forward).toBeEnabled();
    await page.screenshot({ path: info.outputPath(pageName + ".png") });
    for (let i = 0; i < 12; i++) {
      const atEnd = await strip.evaluate(
        (el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
      );
      if (atEnd) break;
      await forward.click();
    }
    await expect(forward).toBeDisabled();
    await expect(
      strip.getByRole("button", { name: "Design", exact: true }),
    ).toBeInViewport({ ratio: 0.95 });
    await page.getByRole("button", { name: "Previous categories" }).click();
    await expect(forward).toBeEnabled();
    if (pageName === "home")
      await page
        .getByRole("button", { name: "All tools", exact: true })
        .click();
  }
});
