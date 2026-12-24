import { chromium, test, expect } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { requirements, uploadFields } from "../src/extension/upload";
test("recognises upload units, dimensions and unsupported fields", () => {
  expect(
    requirements({
      label: "Photo",
      accept: ".jpeg",
      hint: "200x230px, 20-50KB",
    }),
  ).toMatchObject({ width: "200", height: "230", min: "20", max: "50" });
  expect(
    requirements({
      label: "Photo",
      accept: "image/*",
      hint: "JPG 200 × 230 px between 20 KB and 50 KB",
    }),
  ).toMatchObject({
    format: "jpg",
    width: "200",
    height: "230",
    min: "20",
    max: "50",
  });
  expect(
    requirements({
      label: "File",
      accept: "application/pdf",
      hint: "Max 1.5 MB",
    }),
  ).toMatchObject({ format: "pdf", max: "1500" });
  expect(
    requirements({ label: "Movie", accept: "video/*", hint: "" }).choices,
  ).toEqual([]);
});
test("reviews local conversions, blocks stale fields and opens a tool through Verto", async ({}, info) => {
  test.setTimeout(75000);
  // Give a disposable test build access to just the fixture in place of the physical toolbar click.
  const path = info.outputPath("fixture-extension");
  cpSync(resolve("dist"), path, { recursive: true });
  const manifest = JSON.parse(readFileSync(path + "/manifest.json", "utf8"));
  expect(manifest.host_permissions).toBeUndefined();
  manifest.host_permissions = ["http://127.0.0.1/*"];
  writeFileSync(path + "/manifest.json", JSON.stringify(manifest));
  const context = await chromium.launchPersistentContext(
    info.outputPath("profile"),
    {
      channel: "chromium",
      headless: true,
      args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
    },
  );
  try {
    const sw =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker", { timeout: 7000 }));
    const panel = await context.newPage();
    await panel.goto(new URL("panel.html", sw.url()).href);
    await panel.locator(".tool").first().waitFor();
    const site = await context.newPage();
    await site.route("http://127.0.0.1:4174/fixture", (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<form onsubmit="event.preventDefault();document.title='submitted'" onchange="document.title=event.target.id">
<div><label for="photo">Exam photo</label><input id="photo" type=file accept=".jpg"><small>200 × 230 px, 20–50 KB</small></div>
<div><input type=file id="doc" aria-label="Certificate" aria-describedby="hint" accept="application/pdf"><span id="hint">Max 1 MB</span></div>
<input type=file disabled></form>`,
      }),
    );
    await site.emulateMedia({ reducedMotion: "reduce" });
    await site.goto("http://127.0.0.1:4174/fixture");
    await site.bringToFront();
    const click = (name: string) =>
      panel
        .getByRole("button", { name, exact: true })
        .evaluate((el) => (el as HTMLButtonElement).click());
    await panel.setViewportSize({ width: 340, height: 760 });
    await panel.getByRole("combobox", { name: "Tool suite" }).click();
    await panel
      .getByRole("option", { name: "Student & Applicant", exact: true })
      .click();
    await expect(
      panel.getByRole("button", { name: "Smart Upload" }),
    ).toHaveClass(/primary/);
    await click("Verto");
    await expect
      .poll(() => site.evaluate(() => document.activeElement?.tagName))
      .toBe("DIV");
    await site.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished)),
    );
    await site.screenshot({
      path: info.outputPath("verto.png"),
      animations: "disabled",
    });
    await site.keyboard.press("Enter");

    await expect(panel.getByLabel("Minimum KB")).toHaveValue("20");
    const data = await site.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 460;
      const c = canvas.getContext("2d")!,
        img = c.createImageData(400, 460);
      for (let i = 0; i < img.data.length; i++)
        img.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
      c.putImageData(img, 0, 0);
      return canvas.toDataURL().split(",")[1];
    });
    const file = {
      name: "example.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    };
    async function prepare() {
      await panel.locator("input[type=file]").setInputFiles(file);
      await expect(
        panel.getByText("Before", { exact: true }).first(),
      ).toBeVisible();
      await expect(panel.getByAltText("Prepared file")).toBeVisible({
        timeout: 15000,
      });
    }
    await prepare();
    const checks = panel.getByRole("table", { name: "File requirements" });
    await expect(checks).toContainText("200 px");
    await expect(checks).toContainText("20 KB");
    await expect(checks.locator('[data-mismatch="true"]')).toHaveCount(0);
    const download = panel.getByRole("link", {
      name: "Download prepared file",
    });
    await expect(download).toBeVisible();
    expect(
      await panel.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(340);
    expect(await site.locator("#photo").inputValue()).toBe("");
    await panel.getByLabel("Width (px)").fill("180");
    await expect(panel.locator(".file-view").last()).toContainText("180 × 230");
    await expect(checks.locator('[data-mismatch="true"]')).toContainText(
      "180 px",
    );
    await expect(site.locator("#photo")).toHaveValue("");
    await click("Reset");
    await expect(panel.getByLabel("Width (px)")).toHaveValue("200");
    await expect(panel.locator(".file-view").last()).toContainText("200 × 230");
    const split = panel.getByRole("slider", { name: "Reveal original" });
    await split.press("ArrowRight");
    await expect(split).toHaveValue("51");
    await panel.screenshot({ path: info.outputPath("upload.png") });
    await panel
      .locator(".review")
      .screenshot({ path: info.outputPath("review.png") });
    await site
      .locator("#photo")
      .evaluate((el) =>
        el.addEventListener("change", () =>
          el.setAttribute(
            "data-events",
            (el.getAttribute("data-events") || "") + "x",
          ),
        ),
      );
    await panel
      .getByRole("button", { name: "Attach to Exam photo" })
      .evaluate((el) => {
        (el as HTMLButtonElement).click();
        (el as HTMLButtonElement).click();
      });
    await expect(panel.getByText(/Verified in Exam photo/)).toBeVisible();
    await expect(site.locator("#photo")).toHaveAttribute("data-events", "x");
    await expect(download).toBeVisible();
    await expect(split).toBeEnabled();
    await expect(site).toHaveTitle("photo");
    const result = await site.locator("#photo").evaluate(async (el) => {
      const f = (el as HTMLInputElement).files![0];
      const b = await createImageBitmap(f);
      return [f.name, f.type, b.width, b.height, f.size];
    });
    expect(result.slice(0, 4)).toEqual(["example.jpg", "image/jpeg", 200, 230]);
    expect(result[4]).toBeGreaterThanOrEqual(20000);
    expect(result[4]).toBeLessThanOrEqual(50000);
    await click("Certificate");
    await expect(panel.getByLabel("Maximum KB")).toHaveValue("1000");
    await expect(panel.locator(".upload-sheet > p").first()).toHaveText(
      "application/pdf · Max 1 MB",
    );
    await prepare();
    await site.locator("#doc").evaluate((el) => el.replaceWith(el.cloneNode()));
    await click("Attach to Certificate");
    await expect(panel.getByRole("alert")).toContainText("changed");
    await expect(download).toBeVisible();
    expect(await site.locator("#doc").inputValue()).toBe("");
    await click("Rescan");
    await click("Certificate");
    await prepare();
    await click("Attach to Certificate");
    await expect(panel.getByText(/Verified in Certificate/)).toBeVisible();
    await expect(site).toHaveTitle("doc");
    expect(
      await site
        .locator("#doc")
        .evaluate((el) =>
          (el as HTMLInputElement).files![0].slice(0, 5).text(),
        ),
    ).toBe("%PDF-");
    await site.goto("http://127.0.0.1:4174/smart-upload-demo.html");
    const pending = site.waitForEvent("download");
    await site.getByText("Download sample PNG").click();
    const example = info.outputPath("sample.png");
    await (await pending).saveAs(example);
    await site.getByText("Add another field").click();
    await click("Rescan");
    for (const [label, id] of [
      ["Application photo", "photo"],
      ["Supporting document", "proof"],
      ["Profile picture", "avatar"],
      ["Signature", "sign"],
    ]) {
      await click(label);
      await panel.locator("input[type=file]").setInputFiles(example);
      await expect(panel.getByAltText("Prepared file")).toBeVisible({
        timeout: 15000,
      });
      expect(await site.locator("#" + id).inputValue()).toBe("");
      await click("Attach to " + label);
      await expect(
        panel.getByText("Verified in " + label, { exact: false }),
      ).toBeVisible();
      await expect(
        site
          .locator("section")
          .filter({ has: site.locator("#" + id) })
          .locator("output"),
      ).toContainText("Pass");
    }
    await click("Back");
    const search = panel.getByRole("searchbox", {
      name: "Ask Verto or find a tool",
    });
    await search.fill("Resize image");
    await expect(
      panel
        .locator(".file-matches")
        .getByRole("button", { name: "Resize image", exact: true }),
    ).toBeVisible();
    const destination = context.waitForEvent("page");
    await search.press("Enter");
    const fileEditor = await destination;
    await expect(
      fileEditor.getByLabel("Width (px)", { exact: true }).first(),
    ).toBeVisible();
    await fileEditor.close();
    const prompt = "Resize to 800px, convert to JPG and zip";
    await search.fill(prompt);
    const planPage = context.waitForEvent("page");
    await search.press("Enter");
    const fromPanel = await planPage;
    await expect(fromPanel.locator(".flow-board summary")).toHaveCount(3);
    expect(new URL(fromPanel.url()).hash).toBe("");
    expect(new URL(fromPanel.url()).search).toBe("");
    await fromPanel.close();
    await search.clear();
    await site.bringToFront();
    await click("Verto");
    await expect
      .poll(() => site.evaluate(() => document.activeElement?.tagName))
      .toBe("DIV");
    await site.keyboard.type("Resize to 800px, convert to JPG and zip");
    await site.screenshot({
      path: info.outputPath("verto-request.png"),
      animations: "disabled",
    });
    const planned = context.waitForEvent("page");
    await site.keyboard.press("Enter");
    const app = await planned;
    await expect(app.locator(".assistant-heading strong")).toHaveText("Verto");
    await expect(app.locator(".flow-board summary")).toHaveCount(3);
    await expect(app.locator(".flow-board summary").first()).toContainText(
      "800",
    );
    await expect(
      app.getByRole("button", { name: "Run all steps" }),
    ).toBeVisible();
    expect(new URL(app.url()).search).toBe("");
    expect(new URL(app.url()).hash).toBe("");
    await expect(app.locator("html")).toHaveAttribute("data-theme", "student");
    await app.close();
    await site.bringToFront();
    await click("Verto");
    await expect
      .poll(() => site.evaluate(() => document.activeElement?.tagName))
      .toBe("DIV");
    await site.keyboard.type("Resize image");
    const opened = context.waitForEvent("page");
    await site.keyboard.press("Enter");
    const editor = await opened;
    await expect(
      editor.getByLabel("Width (px)", { exact: true }).first(),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
test("targets drop-only widgets, open shadow roots and permitted embedded documents without submitting", async ({}, info) => {
  test.setTimeout(60000);
  const path = info.outputPath("extension");
  cpSync(resolve("dist"), path, { recursive: true });
  const manifest = JSON.parse(readFileSync(path + "/manifest.json", "utf8"));
  expect(manifest.host_permissions).toBeUndefined();
  manifest.host_permissions = ["http://127.0.0.1/*", "http://localhost/*"];
  writeFileSync(path + "/manifest.json", JSON.stringify(manifest));
  const context = await chromium.launchPersistentContext(
    info.outputPath("profile"),
    {
      channel: "chromium",
      headless: true,
      args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
    },
  );
  try {
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const panel = await context.newPage();
    await panel.goto(new URL("panel.html", worker.url()).href);
    await panel.locator(".tool").first().waitFor();
    const site = await context.newPage();
    const base = "http://127.0.0.1:4174/";
    const writes: string[] = [];
    site.on("request", (req) => {
      if (req.method() !== "GET") writes.push(req.method());
    });
    await site.goto(base + "smart-upload-demo.html");
    const pending = site.waitForEvent("download");
    await site.getByText("Download sample PNG").click();
    const sample = info.outputPath("sample.png");
    await (await pending).saveAs(sample);
    await site.goto(base + "smart-upload-widgets.html");
    await site.bringToFront();
    const click = (name: string | RegExp) =>
      panel
        .getByRole("button", { name, exact: typeof name === "string" })
        .evaluate((el) => (el as HTMLButtonElement).click());
    await panel.getByRole("combobox", { name: "Tool suite" }).click();
    await panel
      .getByRole("option", { name: "Student & Applicant", exact: true })
      .click();
    await click("Smart Upload");
    await expect(panel.locator(".field-list button")).toHaveCount(3);
    const load = async (name: string | RegExp) => {
      await click(name);
      await panel.locator("input[type=file]").setInputFiles(sample);
      await expect(panel.getByAltText("Prepared file")).toBeVisible({
        timeout: 15000,
      });
    };
    await load("Cover image");
    await click("Drop on Cover image");
    const unconfirmed = panel.getByText(/Attachment unconfirmed/);
    const manual = panel.getByRole("link", { name: "Download prepared file" });
    await expect(unconfirmed).toBeVisible();
    await expect(manual).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Drop on Cover image" }),
    ).toHaveCount(0);
    await expect(site.locator("output").first()).toContainText("Pass");
    await load("Profile photo");
    await click("Attach to Profile photo");
    await expect(panel.getByText(/Verified in Profile photo/)).toBeVisible();
    await expect(site.locator("output").last()).toContainText("Pass");
    await load(/^Embedded badge/);
    await click("Attach to Embedded badge");
    await expect(panel.getByText(/Verified in Embedded badge/)).toBeVisible();
    await expect(site.frameLocator("iframe").locator("output")).toContainText(
      "Pass",
    );
    await site.getByRole("button", { name: "Add test field" }).click();
    await click("Rescan");
    await load("Delayed clear");
    await click("Attach to Delayed clear");
    await expect(unconfirmed).toBeVisible();
    await expect(site.getByLabel("Delayed clear")).toHaveValue("");
    await expect(site.locator("#clear-status")).toContainText("File cleared");
    await expect(manual).toBeVisible();
    await site.route("http://blocked.test/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<input type=file aria-label="Forbidden">',
      }),
    );
    await site.route("http://localhost:4174/**", (r) =>
      r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: readFileSync("public/smart-upload-embedded.html"),
      }),
    );
    await site.route(base + "outer", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<iframe src="http://localhost:4174/form"></iframe><iframe src="http://blocked.test/form"></iframe>',
      }),
    );
    await site.goto(base + "outer");
    await click("Rescan");
    await expect(panel.locator(".field-list button")).toHaveCount(1);
    await expect(panel.locator(".frame-access")).toContainText("blocked.test");
    await load(/^Embedded badge.*localhost/);
    await site
      .locator("iframe")
      .first()
      .evaluate(
        (el) =>
          ((el as HTMLIFrameElement).src = "http://localhost:4174/replaced"),
      );
    await site.frameLocator("iframe").first().locator("input").waitFor();
    await click("Attach to Embedded badge");
    await expect(panel.getByRole("alert")).toBeVisible();
    expect(
      await site.frameLocator("iframe").first().locator("input").inputValue(),
    ).toBe("");
    await click("Rescan");
    await load(/^Embedded badge.*localhost/);
    await click("Attach to Embedded badge");
    await expect(
      site.frameLocator("iframe").first().locator("output"),
    ).toContainText("Pass");
    expect(
      await site.frameLocator("iframe").last().locator("input").inputValue(),
    ).toBe("");
    await expect(panel.getByText(/Verified in Embedded badge/)).toBeVisible();
    await site.setContent(
      '<input aria-label="Photo" type="file" accept=".png"><span>Max 1 KB</span>',
    );
    await click("Rescan");
    await load("Photo");
    await expect(panel.getByRole("alert")).toContainText(
      "Outside the requested size range",
    );
    await expect(
      panel.getByRole("button", { name: "Attach to Photo" }),
    ).toHaveCount(0);
    await expect(manual).toBeVisible();
    const dims = await site.evaluate(async (base64) => {
      const src = await createImageBitmap(
        await (await fetch("data:image/png;base64," + base64)).blob(),
      );
      return src.width + " × " + src.height + " px";
    }, readFileSync(sample).toString("base64"));
    await site.setContent(
      '<input aria-label="Original" type=file accept=".jpg,.png"><span>' +
        dims +
        "</span>",
    );
    await click("Rescan");
    await load("Original");
    await expect(panel.getByText(/No changes needed/)).toBeVisible();
    await expect(site.locator("input")).toHaveValue("");
    await click("Attach to Original");
    await expect(panel.getByText(/Verified in Original/)).toBeVisible();
    const bytes = await site.locator("input").evaluate(async (el) => {
      const data = await (el as HTMLInputElement).files![0].arrayBuffer();
      return Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
      );
    });
    expect(bytes).toEqual(
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", readFileSync(sample)),
        ),
      ),
    );
    await site.setContent("<p>Manual only</p>");
    await click("Rescan");
    await expect(panel.getByText(/No accessible file fields/)).toBeVisible();
    await panel.locator("input[type=file]").setInputFiles(sample);
    await expect(manual).toBeVisible();
    await expect(panel.getByRole("button", { name: /Attach to/ })).toHaveCount(
      0,
    );
    const manualDownload = panel.waitForEvent("download");
    await manual.click();
    expect(await (await manualDownload).path()).toBeTruthy();
    expect(writes).toEqual([]);
  } finally {
    await context.close();
  }
});

test("custom file lists do not become upload limits or duplicate drop targets", async ({
  page,
}) => {
  await page.setContent(`<div class="filepond--root">
 <label id="picker" class="filepond--drop-label">Browse files</label>
 <input type="file" aria-labelledby="picker" hidden>
 <div>Existing file.jpg Remove 117 KB</div></div>
 <div class="dropzone"><input type="file" aria-label="Upload image" hidden accept="image/png">PNG · 160 × 100 px</div>
 <div class="dropzone"><input type="file" disabled></div>`);
  const { fields } = await page.evaluate(uploadFields, null);
  expect(fields).toHaveLength(2);
  expect(fields[0].label).toBe("Browse files");
  expect(requirements(fields[0]).max).toBe("");
  expect(requirements(fields[1])).toMatchObject({
    format: "png",
    width: "160",
    height: "100",
  });
});

test("a replacement file with the same name invalidates the reviewed selection", async ({
  page,
}) => {
  await page.setContent('<input type=file aria-label="Photo">');
  const input = page.locator("input");
  const file = {
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("one"),
  };
  await input.setInputFiles(file);
  const { fields } = await page.evaluate(uploadFields, null);
  await input.setInputFiles({ ...file, buffer: Buffer.from("two") });
  const result = await page.evaluate(uploadFields, {
    snapshot: fields[0].snapshot,
    data: "YQ==",
    type: file.mimeType,
    name: file.name,
  });
  expect(result.dispatched).toBe(false);
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).files![0].text()),
  ).toBe("two");
});
