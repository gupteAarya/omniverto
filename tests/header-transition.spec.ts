import { catalog } from "../src/tools";
import { groups } from "../src/directory";
import { expect, test } from "@playwright/test";

test("header shields tools while scrolling stays available", async ({
  page,
}) => {
  await page.goto("/");
  const overlay = page.locator(".home-overlay");
  const box = await overlay.boundingBox();
  if (!box) throw new Error("Home overlay is missing");
  await page.mouse.move(box.x + 10, box.y + box.height - 10);
  const initial = await page
    .locator(".home-tools")
    .evaluate((el) => el.scrollTop);
  await page.mouse.wheel(0, 350);
  await expect
    .poll(() => page.locator(".home-tools").evaluate((el) => el.scrollTop))
    .toBeGreaterThan(initial);
  await page.mouse.click(box.x + 10, box.y + box.height - 10);
  await expect(overlay).toBeVisible();
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search all tools" })
    .fill("compress");
  await expect(
    page.locator(".all-tools-directory .tile").first(),
  ).toContainText(/compress/i);
  await expect(page.locator(".all-tools-scroll-frame")).toBeVisible();
});

test("background blur follows the responsive header and fades with the suite tint", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 885, height: 827 });
  await page.goto("/?workspace");
  const home = page.locator(".home-page");
  const fade = () =>
    home.evaluate((element) => {
      const header = element.querySelector(".home-overlay")!;
      const grid = element.querySelector(".home-tools")!;
      const style = getComputedStyle(element, "::before");
      return {
        headerHeight: header.clientHeight,
        padding: parseFloat(getComputedStyle(grid).paddingTop),
        height: parseFloat(style.height),
        mask: style.maskImage,
        tint: style.backgroundColor,
        blur: style.backdropFilter,
        pointerEvents: style.pointerEvents,
      };
    });
  for (const width of [885, 320]) {
    await page.setViewportSize({ width, height: width === 885 ? 827 : 568 });
    await expect
      .poll(async () => {
        const { height, headerHeight, padding } = await fade();
        return [height - headerHeight, padding - headerHeight];
      })
      .toEqual([48, 0]);
    const style = await fade();
    expect(style.mask).toContain("linear-gradient");
    expect(style.mask).toContain("rgba(0, 0, 0, 0");
    expect(style.blur).toBe("blur(10px)");
    expect(style.pointerEvents).toBe("none");
    await page.screenshot({
      path: test.info().outputPath(`home-${width}.png`),
    });
  }
  await page.setViewportSize({ width: 885, height: 827 });
  const general = await fade();
  await page.getByRole("button", { name: /Tool Suites/ }).click();
  await page.getByRole("button", { name: "Use Developer" }).click();
  await expect.poll(async () => (await fade()).tint).not.toBe(general.tint);
  expect((await fade()).mask).toBe(general.mask);
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  const directory = page.locator(".all-tools-scroll");
  const atTop = await directory.evaluate(
    (element) => getComputedStyle(element).maskImage,
  );
  await directory.evaluate((element) => {
    element.scrollTop = 200;
  });
  await expect(directory).toHaveAttribute("data-scrolled", "");
  expect(
    await directory.evaluate((element) => getComputedStyle(element).maskImage),
  ).not.toBe(atTop);
  await page.screenshot({
    path: test.info().outputPath("catalog-scrolled.png"),
  });
  await directory.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(directory).not.toHaveAttribute("data-scrolled", "");
  expect(
    await directory.evaluate((element) => getComputedStyle(element).maskImage),
  ).toBe(atTop);
});

for (const width of [375, 1280]) {
  test(`menu and tool descriptions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const home = page.getByRole("button", { name: "Home", exact: true });
    await expect(home).toHaveText("");
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    const cards = page.locator(".all-tools-directory .tile");
    await expect(cards).toHaveCount(catalog.length);
    expect(await cards.locator("small").allTextContents()).toEqual(
      Array(catalog.length).fill(expect.stringMatching(/\S/)),
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await cards.first().click();
    await expect(
      page.getByRole("region", { name: "File editor" }),
    ).toBeVisible();
    await home.click();
    await expect(page.locator(".home-tools .tile small")).toHaveCount(
      catalog.length,
    );
  });
}

test("View all tools opens the complete catalog from a filtered Home", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Images", exact: true }).click();
  await page
    .getByRole("button", { name: "View all tools", exact: true })
    .click();
  await expect(page.locator(".all-tools-directory .tile")).toHaveCount(
    catalog.length,
  );
  await expect(
    page.getByRole("button", { name: "All tools", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`menu selection and filtering work with motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    const home = page.getByRole("button", { name: "Home", exact: true });
    const allTools = page.getByRole("button", {
      name: "All tools",
      exact: true,
    });
    const indicator = page.locator(".menu-indicator");
    await allTools.click();
    await home.evaluate((button: HTMLButtonElement) => button.click());
    await allTools.evaluate((button: HTMLButtonElement) => button.click());
    await expect
      .poll(async () => {
        const target = await allTools.boundingBox();
        const selection = await indicator.boundingBox();
        return (
          Math.abs(target!.x - selection!.x) +
          Math.abs(target!.width - selection!.width)
        );
      })
      .toBeLessThan(2);
    await page.getByRole("button", { name: "PDFs", exact: true }).click();
    await expect(page.locator(".all-tools-directory fieldset")).toHaveCount(1);
    await expect(page.locator(".all-tools-directory legend")).toContainText(
      "PDFs",
    );
    await expect(page.locator(".grid-exits")).toHaveCount(0);
    await page
      .getByRole("textbox", { name: "Search all tools" })
      .fill("resize");
    await expect(page.locator('[data-tool="pageSize"]')).toBeVisible();
    await page.getByLabel("Search all tools").fill("resize video");
    await expect(
      page.getByText("No tools match “resize video”."),
    ).toBeVisible();
  });
}

test("header controls stay aligned when switching to the directory", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [375, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const positions = () =>
      page.locator("header .brand, header .privacy").evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y } = el.getBoundingClientRect();
          return [Math.round(x), Math.round(y)];
        }),
      );
    const before = await positions();
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    expect(await positions()).toEqual(before);
    await page.getByRole("button", { name: "Home", exact: true }).click();
  }
});

test("catalog search and category selection clear independently", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "View all tools", exact: true })
    .click();
  const search = page.getByRole("textbox", { name: "Search all tools" });
  const filters = page.getByRole("group", {
    name: "Filter all tools by category",
  });
  await search.fill("compress");
  await filters.getByRole("button", { name: "Images", exact: true }).click();
  await filters.getByRole("button", { name: "PDFs", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("2 matching tools");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(
    groups.Images.length + groups.PDFs.length + " matching tools",
  );
  await search.fill("compress");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("compress");
  await expect(page.getByRole("status")).toHaveText("5 matching tools");
});

test("favicon follows browser appearance", async ({ page }) => {
  await page.goto("/");
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  await page.goto(new URL(icon!, page.url()).href);
  for (const scheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.locator("svg path").first()).toHaveCSS(
      "fill",
      scheme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)",
    );
  }
});

test("compact menu gives labels room and keeps Home circular", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 623, height: 828 });
  await page.goto("/tools/");
  const menu = page.locator(".main-menu");
  await expect(menu.getByRole("button", { name: "All tools" })).toHaveCSS(
    "padding-left",
    "18px",
  );
  await page.screenshot({ path: info.outputPath("compact-menu.png") });
  for (const width of [623, 480, 430, 390, 375, 360, 320]) {
    await page.setViewportSize({ width, height: 828 });
    const buttons = await menu.locator("button").evaluateAll((items) =>
      items.map((el) => {
        const { width, height, left, right } = el.getBoundingClientRect();
        return {
          width,
          height,
          left,
          right,
          overflow: el.scrollWidth - el.clientWidth,
        };
      }),
    );
    expect(buttons[0].width).toBe(buttons[0].height);
    for (const [i, button] of buttons.entries()) {
      expect(button.left).toBeGreaterThanOrEqual(
        i === 0 ? 0 : buttons[i - 1].right,
      );
      expect(button.right).toBeLessThanOrEqual(width);
      expect(button.overflow, "menu text fits at " + width).toBeLessThanOrEqual(
        1,
      );
    }
  }
});
