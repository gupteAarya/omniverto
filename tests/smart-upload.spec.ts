import { chromium, test, expect } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { requirements } from "../src/extension/upload";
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
    await panel.getByLabel("Tool suite").selectOption("student");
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
      await expect(panel.getByAltText("Prepared file")).toBeVisible();
    }
    await prepare();
    expect(
      await panel.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(340);
    expect(await site.locator("#photo").inputValue()).toBe("");
    await panel.getByLabel("Width (px)").fill("180");
    await expect(panel.locator(".file-view").last()).toContainText("180 × 230");
    await panel.getByLabel("Width (px)").fill("200");
    await expect(panel.locator(".file-view").last()).toContainText("200 × 230");
    const split = panel.getByRole("slider", { name: "Reveal original" });
    await split.press("ArrowRight");
    await expect(split).toHaveValue("51");
    await panel.screenshot({ path: info.outputPath("upload.png") });
    await click("Attach to Exam photo");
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
    await prepare();
    await site.locator("#doc").evaluate((el) => el.replaceWith(el.cloneNode()));
    await click("Attach to Certificate");
    await expect(panel.getByRole("alert")).toContainText("changed");
    expect(await site.locator("#doc").inputValue()).toBe("");
    await click("Rescan");
    await click("Certificate");
    await prepare();
    await click("Attach to Certificate");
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
    const example = await (await pending).path();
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
      await expect(panel.getByAltText("Prepared file")).toBeVisible();
      expect(await site.locator("#" + id).inputValue()).toBe("");
      await click("Attach to " + label);
      await expect(
        site
          .locator("section")
          .filter({ has: site.locator("#" + id) })
          .locator("output"),
      ).toContainText("Pass");
    }
    await click("Back");
    await click("Verto");
    await expect
      .poll(() => site.evaluate(() => document.activeElement?.tagName))
      .toBe("DIV");
    await site.keyboard.type("Resize to 800px, convert to JPG and zip");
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
