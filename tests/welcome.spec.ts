import { test, expect } from "@playwright/test";
import { catalog } from "../src/tools";
test("returning users bypass the welcome page and can open it from Settings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("File instructions")).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByText("Visit the welcome page")).toHaveAttribute(
    "href",
    "?welcome",
  );
});
test.describe("new visitors", () => {
  test.use({
    storageState: { cookies: [], origins: [] },
    reducedMotion: "reduce",
  });
  test("search opens a real editor without interrupting for setup", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Find a tool").fill("resize image");
    await page
      .locator("#hero-tool-results")
      .getByRole("link", { name: "Resize image" })
      .click();
    await expect(page.getByLabel("Width (px)")).toBeVisible();
    await expect(page.getByText("Choose your workspace")).toHaveCount(0);
    await page.goto("/?welcome");
    await page.getByRole("link", { name: /Browse all/ }).click();
    await expect(page.locator(".directory .tile")).toHaveCount(catalog.length);
  });
  test("mobile navigation opens the extension guide and Verto examples prefill the request", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/");
    await expect(page.locator("nav .dark")).toHaveCSS("white-space", "nowrap");
    const menu = page.getByRole("button", { name: "Sections" });
    await menu.press("Enter");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Tools", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.click();
    await page
      .getByRole("link", { name: "Chrome extension", exact: true })
      .click();
    await page.getByText("Get the Chrome extension").click();
    await expect(
      page.getByRole("dialog", { name: "Chrome extension" }),
    ).toBeVisible();
    await page.goto("/?welcome");
    await page.getByRole("button", { name: /Merge PDFs/ }).click();
    await expect(page.locator(".plan li")).toHaveCount(2);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
    await page.getByText("Try this request").click();
    await expect(page.getByLabel("File instructions")).toHaveValue(
      "Merge PDFs and compress to 1 MB",
    );
  });
});
test("the folder opens on arrival, replays and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?welcome");
  const face = page.locator(".folder-face");
  const angle = () =>
    face.evaluate((el) =>
      parseFloat(getComputedStyle(el).getPropertyValue("--fold")),
    );
  await expect.poll(angle).toBe(-18);
  const button = page.getByRole("button", { name: "Replay folder animation" });
  await button.click();
  await expect.poll(angle).toBeGreaterThan(-15);
  await expect.poll(angle).toBe(-18);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(button).toBeHidden();
  await expect(page.locator(".leaf").first()).toHaveCSS("opacity", "1");
  await expect(page.getByRole("link", { name: /Open source/ })).toHaveAttribute(
    "href",
    "https://github.com/gupteAarya/omniverto",
  );
});
test("hero shortcuts fit the viewport and launch the matching editor", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?welcome");
  const links = page
    .getByRole("group", { name: "Quick tools" })
    .getByRole("link");
  await expect(links).toHaveCount(4);
  for (const width of [320, 390, 768, 900, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await links.evaluateAll((items) =>
        items.every((a) => {
          const r = a.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            a.scrollWidth <= a.clientWidth + 1
          );
        }),
      ),
    ).toBe(true);
  }
  await links.filter({ hasText: "Resize image" }).click();
  await expect(page.getByLabel("Width (px)")).toBeVisible();
});

test("visitors can explore suites, Chrome tools and the practice form", async ({
  page,
}) => {
  await page.goto("/?welcome");
  await page
    .locator("#suites")
    .getByRole("button", { name: "Student & Applicant" })
    .click();
  await expect(page.locator(".suite-sample a").first()).toHaveAttribute(
    "href",
    "tools/exam-photograph-resizer/",
  );
  await page.getByLabel("Search extension tools").fill("font");
  await expect(page.locator(".browser-list")).toContainText("Font inspector");
  await expect(page.locator(".browser-list")).not.toContainText(
    "Colour picker",
  );
  const sample = page.getByRole("group", { name: "Example application photo" });
  await sample.getByRole("button", { name: "Before" }).click();
  await expect(sample.locator("output")).toContainText("PNG · 1200 × 800 px");
  await sample.getByRole("button", { name: "After" }).click();
  await expect(sample.locator("output")).toContainText("JPG · 200 × 230 px");
  await page.getByText("Try the practice form").click();
  await expect(page.locator("#photo")).toHaveAttribute("accept", ".jpg");
});

test("the matching file lifts on shortcut hover and keyboard focus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?welcome");
  const resize = page.locator("[data-shortcut=resize]");
  const photo = page.locator(".polaroid");
  await expect(resize).toHaveCSS("opacity", "1");
  await resize.hover();
  await expect(photo).not.toHaveCSS("translate", "none");
  await page.mouse.move(0, 0);
  await expect(photo).toHaveCSS("translate", "none");
  await page.locator("[data-shortcut=merge]").focus();
  await page.keyboard.press("Tab");
  await expect(resize).toBeFocused();
  await expect(photo).not.toHaveCSS("translate", "none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(photo).toHaveCSS("translate", "none");
});

test("landing page links the latest tools and sends a multiple-output request to Verto", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?welcome");
  await expect(page.locator(".hero")).toContainText(catalog.length + " tools");
  await page.getByLabel("Search extension tools").fill("smart upload");
  await expect(page.locator(".browser-list a")).toHaveAttribute(
    "href",
    "#smart-upload",
  );
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("#tools .matches a")).toHaveCount(10);
    await page.locator("#tools").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: info.outputPath("latest-" + width + ".png"),
    });
  }
  await page.getByRole("button", { name: "Popular", exact: true }).click();
  await expect(page.locator("#tools .matches a")).toHaveCount(8);
  await page.getByRole("button", { name: "New & updated" }).click();
  await expect(
    page.locator('#tools a[href="tools/multiple-outputs/"]'),
  ).toHaveCount(1);
  await page.getByText("Try this request").click();
  await expect(page.getByLabel("File instructions")).toHaveValue(
    "Resize to 800px then export as JPG and WebP and zip",
  );
});
