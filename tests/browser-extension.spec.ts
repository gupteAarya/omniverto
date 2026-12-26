import { unzipSync } from "fflate";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import QRCode from "qrcode";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { tools } from "../src/extension/catalog";
import { convert, colour, contrast } from "../src/extension/utilities";
import { inspect, pick } from "../src/extension/page";
test("29 distinct extension tools and local text conversions", () => {
  expect(new Set(tools.map((t) => t[0])).size).toBe(29);
  expect(contrast("#000000", "#ffffff")).toContain("21.00");
  expect(colour("#00ff00")).toContain("hsl(120, 100%, 50%)");
  for (const id of ["url", "base64"])
    expect(convert(id, convert(id, "🧩 €", "Encode"), "Decode")).toBe("🧩 €");
  expect(convert("time", "1700000000", "")).toContain("2023-11-14");
  expect(convert("time", "1700000000000", "Milliseconds")).toBe(
    convert("time", "1700000000", "Seconds"),
  );
  expect(convert("time", "2023-11-14T22:13:20Z", "Seconds")).toBe("1700000000");
  expect(convert("json", '{"a":1}', "0")).toBe('{"a":1}');
  expect(convert("case", "Hello world", "Title")).toBe("Hello World");
  expect(convert("format", " a\na\n b ", "Unique lines")).toBe("a\nb");
  expect(convert("count", "hello there", "")).toContain("2 words");
  expect(() => convert("json", "{", "")).toThrow();
});
test("page inspectors read the chosen table, font, palette and links", async ({
  page,
}) => {
  await page.setContent(
    '<table><tr><td style="font-family:Arial;color:rgb(1,2,3)">Test</td></tr></table><a href="https://example.org">Test</a>',
  );
  expect(await page.evaluate(inspect, "links")).toContain(
    "https://example.org",
  );
  expect(await page.evaluate(inspect, "palette")).toContain("rgb(1, 2, 3)");
  for (const tool of ["table", "font", "ruler", "element"]) {
    const pending = page.evaluate(pick, tool);
    await page.getByText(/Choose an element/).waitFor();
    await page.locator("td").click();
    const data = await pending;
    if (tool === "table") expect(data.rows).toEqual([["Test"]]);
    if (tool === "font") expect(data.text).toContain("Arial");
    if (tool === "ruler") expect(data.text).toContain("Width");
    if (tool === "element") expect(data.rect?.w).toBeGreaterThan(0);
  }
});
test("unpacked extension saves suite shortcuts and transfers a generated file locally", async ({
  page: website,
}, info) => {
  test.setTimeout(120000);
  await website.goto("/");
  await website.getByRole("button", { name: "Chrome extension" }).click();
  const download = website.waitForEvent("download");
  await website.getByRole("link", { name: "Download ZIP" }).click();
  const zip = await download;
  expect(zip.suggestedFilename()).toBe("omniverto-chrome.zip");
  const path = info.outputPath("omniverto-chrome");
  const entries = unzipSync(readFileSync(await zip.path()));
  expect(entries["manifest.json"]).toBeDefined();
  expect(entries["omniverto-chrome.zip"]).toBeUndefined();
  for (const [name, data] of Object.entries(entries)) {
    const dest = join(path, name);
    expect(dest.startsWith(path + "/")).toBe(true);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, data);
  }
  const context = await chromium.launchPersistentContext(
    info.outputPath("profile"),
    {
      channel: "chromium",
      headless: true,
      args: [
        "--disable-extensions-except=" + path,
        "--load-extension=" + path,
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
  );
  try {
    const sw =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker", { timeout: 7000 }));
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log(e.message));
    await page.setViewportSize({ width: 360, height: 820 });
    await page.goto(new URL("panel.html", sw.url()).href);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(page.locator("section:not(.quick) .tool")).toHaveCount(29);
    const websiteLink = page.getByRole("link", { name: "Open website" });
    const liveURL = new URL(
      "?workspace",
      (process.env.VITE_SITE_URL || "https://omniverto.vercel.app").replace(
        /\/?$/,
        "/",
      ),
    ).href;
    await expect(websiteLink).toHaveAttribute("href", liveURL);
    await expect(
      page.getByRole("link", { name: "Visit Omniverto" }),
    ).toHaveAttribute("href", liveURL);
    await page.evaluate(() =>
      localStorage.setItem("website", "https://omniverto.example/"),
    );
    await page.reload();
    await expect(websiteLink).toHaveAttribute("href", liveURL);
    // Trigger the same session event as a context menu, using real extension APIs.
    const selected = "Resize to 800px, convert to JPG and zip";
    const launched = context.waitForEvent("page", { timeout: 15000 });
    await page.evaluate(async (text) => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      await chrome.storage.session.set({
        ["request-" + tab.windowId]: {
          tool: "plan",
          tabId: tab.id,
          text,
          time: Date.now(),
        },
      });
    }, selected);
    const handoff = await launched;
    await expect(handoff.locator(".flow-board details.step")).toHaveCount(3, {
      timeout: 12000,
    });
    await expect(
      handoff
        .getByRole("log", { name: "Conversation" })
        .getByText(selected, { exact: true }),
    ).toBeVisible();
    expect(new URL(handoff.url()).search).toBe("");
    expect(
      await page.evaluate(async () =>
        Object.keys(await chrome.storage.session.get(null)).filter(
          (k) => k.startsWith("verto-") || k.startsWith("request-"),
        ),
      ),
    ).toEqual([]);
    await handoff.close();
    await page.screenshot({
      path: info.outputPath("panel.png"),
      animations: "disabled",
    });
    await page.getByRole("combobox", { name: "Tool suite" }).click();
    await page
      .getByRole("option", { name: "Student & Applicant", exact: true })
      .click();
    await page.screenshot({
      path: info.outputPath("student-panel.png"),
      animations: "disabled",
    });
    await page.getByRole("combobox", { name: "Tool suite" }).click();
    await page.getByRole("option", { name: "Developer", exact: true }).click();
    await page.screenshot({
      path: info.outputPath("developer-panel.png"),
      animations: "disabled",
    });
    await button("Settings").click();
    await page.screenshot({
      path: info.outputPath("extension-settings.png"),
      animations: "disabled",
    });
    await page.getByLabel("Website address").fill("https://demo.example/tools");
    await button("Save website").click();
    await button("Hide Colour picker").click();
    await expect
      .poll(() =>
        page.evaluate(
          async () =>
            (await chrome.storage.local.get("browser-tools.developer"))[
              "browser-tools.developer"
            ]?.hidden,
        ),
      )
      .toContain("colour");
    await button("Move CSS gradient up").click();
    await page.reload();
    await expect(
      page.getByRole("link", { name: "Open website" }),
    ).toHaveAttribute("href", "https://demo.example/tools");
    await expect(page.locator(".quick .tool").first()).toHaveText(
      "CSS gradient",
    );
    await expect(button("Colour picker")).toHaveCount(0);
    await page.getByRole("combobox", { name: "Tool suite" }).click();
    await page.getByRole("option", { name: "General", exact: true }).click();
    await expect(page.locator(".quick")).toContainText("Colour picker");
    await button("Colour picker").first().click();
    await page.evaluate(() =>
      Object.defineProperty(window, "EyeDropper", {
        configurable: true,
        value: class {
          async open() {
            return { sRGBHex: "#4169e1" };
          }
        },
      }),
    );
    await button("Pick from screen").click();
    await expect(page.locator(".colour-hero")).toContainText("Royal Blue");
    await page.screenshot({
      path: info.outputPath("colour-picker.png"),
      animations: "disabled",
    });
    await page
      .getByRole("slider", { name: "Colour wheel" })
      .press("ArrowRight");
    await expect(page.getByLabel("HEX colour")).not.toHaveValue("#4169E1");
    await page.getByLabel("HEX colour").fill("#ff0000");
    await expect(page.locator(".colour-hero")).toContainText("Red");
    await page.getByLabel("Blue", { exact: true }).press("End");
    await expect(page.getByLabel("HEX colour")).toHaveValue("#FF00FF");
    await page.evaluate(() =>
      Object.defineProperty(navigator.clipboard, "writeText", {
        value: async (text: string) => {
          document.documentElement.dataset.copied = text;
        },
      }),
    );
    await button("Copy all").click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-copied",
      "#FF00FF\nrgb(255, 0, 255)\nhsl(300, 100%, 50%)",
    );
    await button("Pick from screen").click();
    await expect(page.getByLabel("HEX colour")).toHaveValue("#4169E1");
    await button("Choose #FFFFFF").click();
    await expect(page.getByLabel("HEX colour")).toHaveValue("#FFFFFF");
    await button("Reset colour").click();
    await expect(page.getByLabel("HEX colour")).toHaveValue("#4169E1");
    await page.screenshot({ path: info.outputPath("colour.png") });
    await button("Back").click();
    await button("JSON formatter and validator").click();
    await page.getByLabel("Input").fill('{"hello":1}');
    await page.getByRole("combobox", { name: "Indentation" }).click();
    await page.getByRole("option", { name: "4", exact: true }).click();
    await button("Validate & format").click();
    expect(await page.locator("pre").textContent()).toContain(
      '\n    "hello": 1',
    );
    await expect(page.locator("pre")).toContainText('"hello": 1');
    await button("Back").click();
    await button("Microphone recorder").click();
    await button("How to allow access").click();
    await expect(page.locator(".access-help")).toContainText(
      "Use the microphone",
    );
    await expect(page.locator(".guide-pointer")).toBeVisible();
    await button("Start recording").click();
    await expect(button("Stop recording")).toBeVisible();
    await page.waitForTimeout(500);
    await button("Stop recording").click();
    await expect(page.locator("audio")).toBeVisible();
    await button("Back").click();
    await button("Text QR code").click();
    await page.getByLabel("Input").fill("Omniverto");
    await button("Create QR code").click();
    await page.evaluate(() => localStorage.removeItem("omniverto.suites.v1"));
    const next = context.waitForEvent("page");
    await button("Send to Omniverto").click();
    const app = await next;
    await expect(app.getByLabel("Remove qr-code.png")).toBeVisible();
    await expect(app.getByRole("dialog")).toHaveCount(0);
    await expect(app.locator("link[rel=icon]")).toHaveAttribute(
      "href",
      /omniverto-32.png/,
    );
    expect(
      await page.evaluate(async () => {
        const img = new Image();
        img.src = "./omniverto-32.png";
        await img.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, 32, 32).data;
        return (
          data[3] === 0 &&
          data.some((v, i) => i % 4 === 3 && v === 255) &&
          data.every(
            (v, i) => i % 4 === 3 || !data[i - (i % 4) + 3] || v === 255,
          )
        );
      }),
    ).toBe(true);
    await expect(app.locator("[data-tool=crop]")).toHaveCount(1);
    await expect(app.locator("[data-tool=trim]")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("built panel inspects only a local fixture and exports a spreadsheet", async ({}, info) => {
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
        contentType: "text/html",
        body: "<title>Local example</title><table><tr><td>First</td><td>Second</td></tr></table>",
      }),
    );
    await site.goto("http://127.0.0.1:4174/fixture");
    await site.bringToFront();
    await panel
      .getByRole("button", { name: "Page metadata & SEO" })
      .evaluate((el) => (el as HTMLButtonElement).click());
    await expect(panel.locator(".result-preview")).toContainText(
      "Local example",
    );
    await panel
      .getByLabel("Back", { exact: true })
      .evaluate((el) => (el as HTMLButtonElement).click());
    await panel
      .getByRole("button", { name: "Extract table" })
      .evaluate((el) => (el as HTMLButtonElement).click());
    await site
      .getByText("Choose an element", { exact: false })
      .waitFor({ timeout: 5000 });
    await site.locator("td").first().click();
    await expect(panel.getByText("table.csv")).toBeVisible();
    await expect(panel.getByText("table.xlsx")).toBeVisible();
    await panel
      .getByLabel("Back", { exact: true })
      .evaluate((el) => (el as HTMLButtonElement).click());
    await panel
      .getByRole("button", { name: "Font inspector" })
      .evaluate((el) => (el as HTMLButtonElement).click());
    await site.getByText("Choose an element", { exact: false }).waitFor();
    await site.locator("td").first().click();
    await expect(panel.locator(".type-specimen img")).toHaveCount(3);
    await expect(panel.locator(".type-specimen")).toContainText("Bold");
    const initial = await panel
      .locator(".type-specimen img")
      .first()
      .getAttribute("src");
    await panel.getByLabel("Example text").fill("Hello Omniverto");
    await expect(panel.getByAltText("Hello Omniverto")).toHaveCount(3);
    await expect(
      panel.locator(".type-specimen img").first(),
    ).not.toHaveAttribute("src", initial!);
    await panel.setViewportSize({ width: 350, height: 820 });
    await panel.screenshot({ path: info.outputPath("font.png") });
    await site.evaluate(
      (url) => {
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 100;
        const c = canvas.getContext("2d")!;
        c.fillStyle = "white";
        c.fillRect(0, 0, 600, 100);
        c.fillStyle = "black";
        c.font = "56px Arial";
        c.fillText("SAMPLE TEXT", 15, 70);
        for (const src of [url, canvas.toDataURL()]) {
          const image = new Image();
          image.src = src;
          document.body.append(image);
        }
      },
      await QRCode.toDataURL("test-code", { width: 240 }),
    );
    for (const [i, name, expected] of [
      [0, "Scan QR code", "test-code"],
      [1, "Image to text", "SAMPLE"],
    ] as const) {
      await panel
        .getByLabel("Back", { exact: true })
        .evaluate((el) => (el as HTMLButtonElement).click());
      await panel
        .getByRole("button", { name, exact: true })
        .evaluate((el) => (el as HTMLButtonElement).click());
      await site
        .getByText("Choose an element", { exact: false })
        .waitFor({ timeout: 5000 });
      await site.locator("img").nth(i).click();
      await expect(panel.locator(".result-preview")).toContainText(expected, {
        timeout: 10000,
      });
    }
  } finally {
    await context.close();
  }
});

for (const width of [360, 1280])
  test(
    "extension guide cursor and navigation at " + width,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await page.getByRole("button", { name: "Chrome extension" }).click();
      const dialog = page.getByRole("dialog", { name: "Chrome extension" });
      for (let i = 0; i < 16; i++) {
        await expect(dialog.getByLabel("Replay animation")).toBeVisible();
        const stage = dialog.locator(".guide-stage");
        await expect(stage.locator(".guide-pointer")).toBeVisible();
        expect(
          await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
        if (i !== 9)
          expect(
            await stage.evaluate((el) => {
              const cursor = el
                .querySelector(".guide-pointer")!
                .getBoundingClientRect();
              const target = Array.from(el.querySelectorAll("[data-hit]"))
                .at(-1)!
                .getBoundingClientRect();
              return (
                Math.abs(
                  cursor.x +
                    cursor.width * 0.125 -
                    target.x -
                    target.width * 0.56,
                ) < 3 &&
                Math.abs(
                  cursor.y +
                    cursor.height * 0.125 -
                    target.y -
                    target.height * 0.56,
                ) < 3
              );
            }),
          ).toBe(true);
        if ([0, 3, 4, 7, 11, 12].includes(i))
          await dialog.screenshot({
            path: info.outputPath("step-" + i + ".png"),
          });
        if (i < 15)
          await dialog
            .locator(".guide-bottom")
            .getByRole("button", {
              name: i === 5 ? "Customise" : i === 10 ? "Permissions" : "Next",
              exact: true,
            })
            .click();
      }
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await dialog.getByLabel("Pause animation").click();
      await dialog.getByLabel("Resume animation").click();
      await expect(dialog.getByLabel("Replay animation")).toBeVisible();
    },
  );

test("inspect metadata, nested gradients, inline SVG and image dimensions", async ({
  page,
}) => {
  await page.setContent(`<meta name="description" content="Test page"><h1>Title</h1>
 <div style="background:linear-gradient(red,blue)"><button>Inspect</button></div>
 <svg width="80" height="80"><circle cx="40" cy="40" r="30"/></svg>
 <img width="40" height="40" alt="Sample" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">`);
  const seo = await page.evaluate(inspect, "seo");
  expect(seo).toContain("Description: Test page");
  expect(seo).toContain("Images missing alt: 0");
  for (const [tool, selector, expected] of [
    ["gradient", "button", "linear-gradient"],
    ["svg", "circle", "<circle"],
    ["image", "img", "Original: 1 × 1"],
  ]) {
    const result = page.evaluate(pick, tool);
    await page.getByText(/Choose an element/).waitFor();
    await page.locator(selector).click();
    expect((await result).text).toContain(expected);
  }
});
