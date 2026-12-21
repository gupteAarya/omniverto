import { expect, test } from "@playwright/test";

test("Home starts with cards behind the header and stays at the chosen position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1465, height: 816 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const grid = page.locator(".home-tools");
  const offset = () => grid.evaluate((el) => el.scrollTop);
  await expect.poll(offset).toBeGreaterThan(4);
  const start = await offset();
  const cards = grid.locator(".tile");
  const first = await cards.first().boundingBox();
  expect(first!.y).toBeLessThan(0);
  expect(first!.y).toBeGreaterThan(-first!.height * 0.25);
  const thirdRow = await cards.nth(8).boundingBox();
  // The desktop reference places the OCR row at 320 CSS pixels.
  expect(Math.abs(thirdRow!.y - 320)).toBeLessThan(10);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1100);
  expect(await offset()).toBe(start);
  await grid.evaluate((el) => el.scrollBy(0, 120));
  await page.waitForTimeout(700);
  expect(await offset()).toBe(start + 120);
});

test("format choices support keyboard selection, escape, tab and outside click", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.locator("[data-tool=convert]").click();
  const picker = page.getByRole("combobox", { name: "Output format" });
  await expect(page.locator("select")).toHaveCount(0);
  await picker.focus();
  await picker.press("ArrowDown");
  const menu = page.getByRole("listbox");
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole("option", { selected: true })).toHaveText("jpg");
  await picker.press("ArrowDown");
  await picker.press("Enter");
  await expect(picker).toHaveText("png");
  await expect(picker).toBeFocused();
  await picker.press("w");
  await picker.press("Escape");
  await expect(picker).toHaveText("png");
  await picker.click();
  await page.getByRole("heading", { name: "Convert image formats" }).click();
  await expect(menu).toBeHidden();
  await picker.click();
  await picker.press("Tab");
  await expect(menu).toBeHidden();
  await expect(page.getByLabel("Output quality (%)")).toBeFocused();
});

for (const width of [320, 1280])
  test("tool picker fits and filters steps at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 760 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "All tools", exact: true }).click();
    await page.locator("[data-tool=resize]").click();
    const add = page.getByRole("button", { name: "Add step" });
    await add.click();
    const search = page.getByRole("combobox", { name: "Find a tool to add" });
    await expect(search).toBeFocused();
    await expect(page.locator(".control-menu")).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: test.info().outputPath("menu" + width + ".png"),
    });
    await search.fill("zzzzzz");
    await expect(page.getByText("No matching tools.")).toBeVisible();
    await search.fill("compress image");
    await search.press("Enter");
    await expect(page.getByText("2. Compress image")).toBeVisible();
    await page.getByRole("combobox", { name: "Image format" }).click();
    await expect(page.getByRole("listbox")).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: test.info().outputPath("format" + width + ".png"),
    });
    await page.getByRole("option", { name: "webp" }).click();
    await expect(
      page.getByRole("combobox", { name: "Image format" }),
    ).toHaveText("webp");
  });

test("the assistant's review dialog keeps the picker inside its focus boundary", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const data = await page.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await page.getByLabel("File instructions").fill("add watermark");
  await page.getByLabel("Plan request").click();
  await page
    .getByRole("button", { name: "Run tool", exact: true })
    .click({ timeout: 4000 });
  const dialog = page.getByRole("dialog");
  const pos = dialog.getByRole("combobox", { name: "Position" });
  await pos.click({ timeout: 4000 });
  await expect(dialog.getByRole("listbox")).toBeInViewport({ ratio: 1 });
  await pos.press("Escape");
  await expect(pos).toBeFocused();
  await pos.click();
  await dialog.getByRole("option", { name: "Top right" }).click();
  await expect(pos).toHaveText("Top right");
});

test.describe("touch menus", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });

  test("changing the batch file works by touch without a system picker", async ({
    page,
  }) => {
    await page.goto("/");
    const buffer = Buffer.from(
      await page.evaluate(
        () => document.createElement("canvas").toDataURL().split(",")[1],
      ),
      "base64",
    );
    await page.locator("input[type=file]").setInputFiles(
      ["one.png", "two.png"].map((name) => ({
        name,
        mimeType: "image/png",
        buffer,
      })),
    );
    await page.getByRole("button", { name: "All tools", exact: true }).tap();
    await page.locator("[data-tool=resize]").tap();
    const picker = page.getByRole("combobox", { name: "Choose file" });
    await picker.tap();
    await page.getByRole("option", { name: "two.png" }).tap();
    await expect(picker).toHaveText("two.png");
    await expect(page.getByRole("listbox")).toBeHidden();
    await page.getByRole("button", { name: "Add step" }).tap();
    const search = page.getByRole("combobox", { name: "Find a tool to add" });
    await search.fill("rotate image");
    await page.getByRole("option", { name: "Rotate image" }).tap();
    await expect(
      page.getByRole("button", { name: "2. Rotate image" }),
    ).toBeVisible();
    await expect(page.getByLabel("Remove step")).toBeInViewport({ ratio: 1 });
  });
});

test("manual and assistant editors share field, picker and action styles", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const styles = async () => {
    const values = [];
    for (const control of [
      page.getByLabel("Width (px)"),
      page.getByRole("combobox", { name: "Fit" }),
      page.getByRole("button", { name: "Add step" }),
      page.getByRole("button", { name: /^(Run tool|Download PNG)$/ }),
    ]) {
      values.push(
        await control.evaluate((el) => {
          const style = getComputedStyle(el);
          return [
            style.backgroundColor,
            style.color,
            style.borderRadius,
            style.height,
            style.fontFamily,
            style.fontSize,
            style.fontWeight,
          ];
        }),
      );
    }
    return values;
  };
  await page.locator("[data-tool=resize]").click();
  const manual = await styles();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByLabel("File instructions").fill("resize to 800px");
  await page.getByLabel("Plan request").click();
  await expect(page.getByRole("button", { name: "Run tool" })).toBeEnabled();
  await page.mouse.move(0, 0);
  expect(await styles()).toEqual(manual);
});

test("menus fade in and out and respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page.locator("[data-tool=convert]").click();
  const trigger = page.getByRole("combobox", { name: "Output format" });
  const menu = page.locator(".control-menu");
  await trigger.click();
  await expect(menu).toHaveCSS("transition-property", "opacity");
  await expect(menu).toHaveCSS("transition-duration", "0.13s");
  await expect(menu).toHaveCSS("opacity", "1");
  await trigger.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await trigger.click();
  await expect(menu).toHaveCSS("transition-duration", "0s");
  await expect(menu).toHaveCSS("opacity", "1");
});
