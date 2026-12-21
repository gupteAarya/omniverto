import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { catalog, searchTools } from "../src/tools";
import { toolPath } from "../src/tool-routes";

test.use({
  storageState: { cookies: [], origins: [] },
  reducedMotion: "reduce",
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 1280, height: 800 },
]) {
  test(`first task is discoverable and downloadable at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "Find a tool" });
    await expect(search).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath("welcome.png") });
    await search.fill("PNG to JPG");
    const match = page
      .locator("#hero-tool-results")
      .getByRole("link", { name: "Convert image formats" });
    await expect(match).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath("search.png") });
    await search.press("Escape");
    await expect(match).toBeHidden();
    await expect(search).toBeFocused();
    await search.press("Enter");
    await expect(page).toHaveURL(new RegExp("/" + toolPath("convert") + "$"));
    const editor = page.getByRole("region", { name: "File editor" });
    await expect(
      editor.getByRole("heading", { name: "Convert image formats" }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 40;
      canvas.height = 30;
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator("input[type=file]").setInputFiles({
      name: "Photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    const download = page.waitForEvent("download");
    await editor
      .getByRole("button", { name: "Download JPG", exact: true })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.jpg$/i);
    expect(readFileSync(await file.path()).subarray(0, 3)).toEqual(
      Buffer.from([0xff, 0xd8, 0xff]),
    );
    await page.goto("/");
    await expect(page.getByLabel("File instructions")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "general");
  });
}

test("a landing search carries all matches into the catalogue and opens an editor", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Find a tool" });
  await search.fill("pdf");
  const count = searchTools(
    catalog.map((t) => t.id),
    "pdf",
  ).length;
  await expect(
    page.getByRole("link", { name: `See all ${count} matching tools` }),
  ).toBeVisible();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/tools\/\?q=pdf$/);
  const directorySearch = page.getByLabel("Search all tools");
  await expect(directorySearch).toHaveValue("pdf");
  await expect(page.locator(".directory .tile")).toHaveCount(count);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Merge PDF", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Merge PDF", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(directorySearch).toHaveValue("pdf");
  await directorySearch.fill("merge pdfs");
  await expect(page.locator(".directory .tile")).toHaveCount(1);
});

test("a voluntary suite choice is persistent and the full catalogue stays accessible", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Choose a suite", exact: true }).click();
  const picker = page.getByRole("dialog");
  await expect(picker).toContainText("Tool Suites");
  await page.getByRole("button", { name: "Use Student & Applicant" }).click();
  await expect(picker).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "student");
  await page.reload();
  await expect(picker).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "student");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await expect(page.locator(".directory .tile")).toHaveCount(catalog.length);
});

test("search launches the existing Video to GIF steps without an intermediate tool directory", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Find a tool").fill("mp4 to gif");
  await page
    .locator("#hero-tool-results")
    .getByRole("link", { name: "Video to GIF", exact: true })
    .click();
  const editor = page.getByRole("region", { name: "File editor" });
  await expect(
    editor.getByRole("heading", { name: "Extract frames" }),
  ).toBeVisible();
  await expect(editor.locator(".studio-body")).toContainText("Create GIF");
  await expect(
    editor.getByRole("button", { name: "Run all steps" }),
  ).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByLabel("Search all tools")).toHaveValue("mp4 to gif");
  await expect(
    page.getByRole("button", { name: "Video to GIF", exact: true }),
  ).toBeVisible();
});

test("direct catalogue visits count toward the start-page suggestion but specific tool links do not", async ({
  page,
}) => {
  for (let i = 0; i < 3; i++) {
    await page.goto("/tools/resize-image/");
    await expect(page.getByLabel("Width (px)")).toBeVisible();
  }
  const suggestion = page.getByRole("group", { name: "Start page" });
  for (let i = 0; i < 3; i++) {
    await page.goto("/tools/");
    await expect(page.getByLabel("Search all tools")).toBeVisible();
    if (i < 2) await expect(suggestion).toHaveCount(0);
  }
  await suggestion.getByRole("button", { name: "Yes, open All tools" }).click();
  await page.goto("/");
  await expect(page.getByLabel("Search all tools")).toBeVisible();
  await expect(suggestion).toHaveCount(0);
});

for (const startInTools of [true, false]) {
  test(`an explicit ${startInTools ? "All tools" : "Home"} preference survives task links without prior suite selection`, async ({
    page,
  }) => {
    await page.goto("/?welcome");
    await page.evaluate(
      (value) =>
        localStorage.setItem("omniverto.start-in-tools", String(value)),
      startInTools,
    );
    const nav = page.getByRole("button", {
      name: startInTools ? "All tools" : "Home",
      exact: true,
    });
    await page.goto("/");
    await expect(nav).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/tools/resize-image/");
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    await page.goto("/?workspace=prompt#Resize%20to%20800px");
    await expect(page.getByLabel("File instructions")).toHaveValue(
      "Resize to 800px",
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await expect(nav).toHaveAttribute("aria-current", "page");
    await page
      .getByRole("button", { name: "Tool Suites · General", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Use Developer", exact: true })
      .click();
    await page.goto("/");
    await expect(nav).toHaveAttribute("aria-current", "page");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "developer",
    );
  });
}
