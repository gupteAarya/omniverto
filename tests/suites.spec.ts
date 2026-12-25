import { expect, test } from "@playwright/test";
import { catalog } from "../src/tools";
test.use({
  storageState: { cookies: [], origins: [] },
  reducedMotion: "reduce",
});
for (const width of [320, 390, 768, 1024, 1440])
  test("first visit and suite switching at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page
      .locator(".hero")
      .getByRole("link", { name: "Open Omniverto" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(page.getByLabel("File instructions")).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".main-menu .menu-indicator")).toHaveCSS(
      "width",
      "44px",
    );
    await expect(page.locator(".main-menu .menu-indicator")).toHaveCSS(
      "height",
      "44px",
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", "general");
    await page.getByRole("button", { name: /Tool Suites/ }).click();
    await expect(dialog).toContainText("Tool Suites");
    await page.screenshot({ path: test.info().outputPath("first.png") });
    await page.getByRole("button", { name: "Use Developer" }).click();
    await page.reload();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "developer",
    );
    await page.screenshot({ path: test.info().outputPath("home.png") });
    expect(
      await page
        .locator("header")
        .first()
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    await expect(page.locator(".directory .tile")).toHaveCount(catalog.length);
    await page.getByRole("button", { name: /Tool Suites/ }).click();
    await page.getByRole("button", { name: "Use Creator" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "creator");
  });
test("personal tools can be ordered, pinned, removed, renamed and deleted independently", async ({
  page,
}) => {
  await page.goto("/?workspace");
  const click = async (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.reload();
  await click(/Tool Suites/);
  await click("New suite");
  await page.getByLabel("Suite name").fill("Weekend");
  for (const name of ["Crop image", "Merge PDF"]) {
    await click("Add a tool");
    await page.getByLabel("Search all tools to add").fill(name);
    await page
      .getByRole("option", { name: new RegExp(name) })
      .first()
      .click();
  }
  await click("Quick access Crop image");
  await click("Pin Crop image");
  await click("Creator colour");
  await click("Save & use");
  await page.reload();
  const tiles = page.locator(".home-tools .tile");
  await expect(tiles).toHaveCount(2);
  await expect(page.locator(".home-description [role=status]")).toHaveText(
    "2 tools · 2 categories",
  );
  await expect(tiles.first()).toHaveAttribute("data-tool", "crop");
  await click(/Tool Suites/);
  await click("Customise Weekend");
  await page.getByLabel("Suite name").fill("Friday");
  await click("Pin Crop image");
  await click("Quick access Crop image");
  await click("Move Crop image up");
  await click("Save & use");
  await expect(tiles.first()).toHaveAttribute("data-tool", "crop");
  await expect(
    page.getByRole("group", { name: "Suite shortcuts" }),
  ).toHaveCount(0);
  await click(/Tool Suites/);
  await click("Use General");
  await expect(tiles).toHaveCount(catalog.length);
  await click(/Tool Suites/);
  await click("Customise Friday");
  await click("Delete suite");
  await click("Confirm delete");
  await page.reload();
  await click(/Tool Suites/);
  await expect(page.getByText("Friday", { exact: true })).toHaveCount(0);
});

import { defaults, keys } from "../src/suites";
import { groups } from "../src/directory";
import { parse } from "../src/agent";
import { conflict } from "../src/workflow";
import { specialties } from "../src/suite-catalog";
import { validatePlan } from "../src/remote-plan";

test("all tools are unique, available in General and usable by the planner", () => {
  const ids = catalog.map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(Object.values(groups).flat().sort()).toEqual([...ids].sort());
  for (const theme of keys) {
    const suite = defaults(theme);
    expect(suite.quick.length).toBe(3);
    expect(suite.quick.every((id) => suite.tools.includes(id))).toBe(true);
    for (const tool of specialties.filter((t) => t.suite === theme)) {
      expect(suite.tools).toContain(tool.id);
      expect(parse(tool.label, []).map((s) => s.id)).toEqual([tool.id]);
    }
  }
  expect(defaults("developer").tools).toContain("tiles");
  expect(parse("split sprite sheet", [])[0].id).toBe("tiles");
  expect(parse("decode url", [])[0].p.mode).toBe("Decode");
  expect(parse("generate a UUID", [])[0].id).toBe("uuid");
  expect(() =>
    validatePlan([{ id: "wifi", p: { password: "example" } }]),
  ).toThrow();
  expect(() =>
    validatePlan([{ id: "vcard", p: { name: "example" } }]),
  ).toThrow();
});
test("ambiguous requests favour the suite while explicit steps span multiple suites", () => {
  const file = new File([], "a.png", { type: "image/png" });
  for (const [theme, expected] of [
    ["student", "examPhoto"],
    ["creator", "social"],
    ["developer", "resize"],
  ] as const) {
    const tools = defaults(theme).tools;
    expect(parse("resize this photo", [file], "image", tools)[0].id).toBe(
      expected,
    );
    const steps = parse(
      "image to pixel art then social media image resizer then image to Base64",
      [file],
      "image",
      tools,
    );
    expect(steps.map((s) => s.id)).toEqual(["pixelArt", "social", "base64"]);
    expect(conflict([file], steps)).toBeUndefined();
  }
});
test("dragging a shortcut persists and resetting restores only that suite", async ({
  page,
}) => {
  await page.goto("/?workspace");
  const click = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true }).click();
  await click(/Tool Suites/);
  await click("Customise Developer");
  const rows = page.locator(".suite-list>div");
  await rows.nth(1).dragTo(rows.first());
  await expect(rows.first()).toContainText("Favicon generator");
  await click("Save & use");
  await page.reload();
  const items = page
    .getByRole("group", { name: "Suite shortcuts" })
    .getByRole("button");
  await expect(items.first()).toContainText("Favicon generator");
  await click(/Tool Suites/);
  await click("Customise Developer");
  await click("Reset");
  await click("Save & use");
  await expect(items.first()).toContainText("JSON formatter");
});

test("suite changes animate shortcuts and update counts while preserving the brand", async ({
  page,
}) => {
  await page.goto("/?workspace");
  const count = page.locator(".home-description [role=status]");
  await expect(count).toHaveText(
    catalog.length + " tools · " + Object.keys(groups).length + " categories",
  );
  const logo = () =>
    page
      .locator(".brand-accent")
      .evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
  const yellow = await logo();
  expect(yellow).toContain("255, 235, 85");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() =>
    document.addEventListener("animationstart", (event) => {
      if (event.animationName === "suite-in")
        document.documentElement.dataset.animated = "yes";
    }),
  );
  await page.getByRole("button", { name: /Tool Suites/ }).click();
  await page.getByRole("button", { name: "Use Developer" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-animated", "yes");
  await expect(page.locator("html")).not.toHaveClass(/switching-suite/);
  const ids = defaults("developer").tools;
  const categories = Object.values(groups).filter((group) =>
    group.some((id) => ids.includes(id)),
  ).length;
  await expect(count).toHaveText(
    ids.length + " tools · " + categories + " categories",
  );
  await expect(page.locator(".home-tools .tile")).toHaveCount(ids.length);
  expect(await logo()).toEqual(yellow);
});
