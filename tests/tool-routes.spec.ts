import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { catalog } from "../src/tools";
import { pageInfo, toolPath, toolRoute } from "../src/tool-routes";

test("every published tool has static content and a directory link", async ({
  page,
}) => {
  const directory = readFileSync("dist/tools/index.html", "utf8");
  const entries = catalog.map(({ id }) => {
    const path = toolPath(id);
    expect(directory).toContain('href="' + path + '"');
    expect(toolRoute("/prefix/" + path)).toEqual({ root: "/prefix/", id });
    return readFileSync("dist/" + path + "index.html", "utf8");
  });
  const pages = await page.evaluate(
    (html) =>
      html.map((source) => {
        const doc = new DOMParser().parseFromString(source, "text/html");
        return [
          doc.title,
          doc.querySelector("meta[name=description]")?.getAttribute("content"),
          doc.querySelector("h1")?.textContent,
          doc.querySelector("link[rel=canonical]")?.getAttribute("href"),
        ];
      }),
    entries,
  );
  for (const [i, { id, label }] of catalog.entries()) {
    const { title, description } = pageInfo(id);
    expect(title).toBe("Omniverto · " + label);
    expect(pages[i].slice(0, 3)).toEqual([title, description, label]);
    expect(pages[i][3]).toMatch(new RegExp(toolPath(id) + "$"));
  }
});

test.describe("direct links", () => {
  test.use({
    storageState: { cookies: [], origins: [] },
    reducedMotion: "reduce",
  });
  test("a new visitor can edit, reload and return to the full catalogue", async ({
    page,
  }) => {
    await page.goto("/tools/resize-image/");
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    await expect(page.getByText("Choose your workspace")).toHaveCount(0);
    await expect(page).toHaveTitle("Omniverto · Resize image");
    await page.reload();
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    expect(
      await page.evaluate(() => new URL("./ocr/", document.baseURI).pathname),
    ).toBe("/ocr/");
    await page.locator(".studio-close").click();
    await expect(page).toHaveURL(/\/tools\/$/);
    await expect(page).toHaveTitle("Omniverto · All tools");
    await expect(page.locator(".directory a.tile")).toHaveCount(catalog.length);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.getByLabel("File instructions")).toBeVisible();
    await expect(page).toHaveURL(/\/\?workspace$/);
    await expect(page).toHaveTitle("Omniverto · File workspace");
  });
  test("legacy links still open the matching editor", async ({ page }) => {
    await page.goto("/?tool=resize");
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    await expect(page).toHaveURL(/\/tools\/resize-image\/$/);
  });
});

test("Back and Forward keep the uploaded file and search in this workspace", async ({
  page,
}) => {
  await page.goto("/tools/");
  const query = page.getByLabel("Search all tools");
  await query.fill("resize");
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((value) => resolve(value!)),
    );
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([blob], "my-private-file.png", { type: "image/png" }),
    );
    window.dispatchEvent(new DragEvent("drop", { dataTransfer }));
  });
  const card = page.locator("a[data-tool=resize]");
  await expect(card).toHaveAttribute("href", "tools/resize-image/");
  await card.click();
  await expect(page).toHaveURL(/\/tools\/resize-image\/$/);
  await expect(page.locator(".source-row")).toContainText(
    "my-private-file.png",
  );
  await page.goBack();
  await expect(query).toHaveValue("resize");
  await expect(
    page.getByRole("button", { name: "Remove my-private-file.png" }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.locator(".source-row")).toContainText(
    "my-private-file.png",
  );
  await page.locator(".studio-close").click();
  await expect(query).toHaveValue("resize");
});

test("the catalogue and related tools can be followed without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.goto("/");
    await page
      .getByRole("link", { name: "Browse all Omniverto tools" })
      .click();
    await page.getByRole("link", { name: "Resize image", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Resize image" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Crop image" }).click();
    await expect(page).toHaveURL(/\/tools\/crop-image\/$/);
  } finally {
    await page.close();
  }
});

test("browser titles use Omniverto first across the workspace", async ({
  page,
}) => {
  await page.goto("/?welcome");
  await expect(page).toHaveTitle(
    "Omniverto · All your file tools in one place",
  );
  await page.goto("/?workspace");
  await expect(page).toHaveTitle("Omniverto · File workspace");
  for (const section of ["All tools", "Recents", "Settings"]) {
    await page.getByRole("button", { name: section, exact: true }).click();
    await expect(page).toHaveTitle("Omniverto · " + section);
  }
});
