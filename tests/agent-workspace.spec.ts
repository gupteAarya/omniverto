import { test, expect } from "@playwright/test";
test("prompt builds an editable, reorderable and reusable flow", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("File instructions")
    .fill("Resize to 800px, convert to JPG and zip");
  await page.getByLabel("Plan request").click();
  await page.waitForTimeout(410);
  await page.screenshot({ path: test.info().outputPath("transition.png") });
  const nodes = page.locator(".flow-board summary");
  await expect(nodes).toHaveCount(3);
  await expect(page.locator(".assistant-heading strong")).toHaveText("Verto");
  await page.waitForTimeout(650);
  await page.screenshot({ path: test.info().outputPath("ready.png") });
  await expect(page.locator(".flow-board details[open]")).toHaveCount(3);
  await expect(page.locator(".flow-board .badge svg")).toHaveCount(3);
  const fields = page.locator(".fields").first();
  expect(
    await fields.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    ),
  ).toBe(2);
  const run = page.getByRole("button", { name: "Run all steps" });
  const bounds = await page.locator(".flow-board").boundingBox();
  const button = await run.boundingBox();
  expect(button!.y + button!.height).toBeLessThanOrEqual(
    bounds!.y + bounds!.height,
  );
  await nodes.first().click();
  await expect(page.getByLabel("Width (px)")).toBeHidden();
  await nodes.first().click();
  await page.getByLabel("Width (px)").fill("416");
  await page.getByLabel("Move step down").first().click();
  await expect(nodes.nth(1)).toContainText("416");
  await page.getByRole("button", { name: "Add step" }).click();
  await page
    .getByRole("option", { name: "Bulk rename files", exact: true })
    .click();
  await expect(nodes).toHaveCount(4);
  await page.getByRole("button", { name: "Bookmark steps" }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
  await page.locator(".bookmark-open").click();
  await page.locator(".step-map .choose-step").nth(1).click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("416");
});
test("compact workflow handles failed replanning without losing edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const input = page.getByLabel("File instructions");
  await input.fill("Resize to 420px");
  await page.getByLabel("Plan request").click();
  await page.getByLabel("Width (px)").fill("510");
  await input.fill("???");
  await page.getByLabel("Plan request").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Width (px)")).toHaveValue("510");
  await expect(page.locator(".agent-pointer")).toHaveCSS("opacity", "0");
  await expect(page.locator(".extension-shortcut")).toBeHidden();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".extension-shortcut")).toBeVisible();
});

test("typing and clearing leave the Home grid still", async ({ page }) => {
  await page.goto("/");
  const read = () => page.locator(".home-tools").evaluate((el) => el.scrollTop);
  await expect.poll(read).toBeGreaterThan(5);
  const field = page.getByLabel("File instructions");
  await field.fill("resize");
  await page.waitForTimeout(950);
  const paused = await read();
  await page.waitForTimeout(350);
  expect(await read()).toBe(paused);
  await field.clear();
  await page.waitForTimeout(600);
  expect(await read()).toBe(paused);
});
for (const width of [375, 1280]) {
  test(
    "agent offers a correction inside the request panel at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await page.addInitScript(() =>
        Object.defineProperty(window, "LanguageModel", { value: undefined }),
      );
      await page.reload();
      const field = page.getByLabel("File instructions");
      await field.fill("Resize this");
      await page.getByLabel("Plan request").click();
      await expect(page.locator(".request-rail [role=alert]")).toContainText(
        "width",
      );
      await page.screenshot({ path: test.info().outputPath("question.png") });
      await page.getByText("No, let me clarify").click();
      await expect(field).toBeFocused();
      await field.fill("PNG under 120 KB");
      await page.getByLabel("Plan request").click();
      await expect(page.locator(".agent-question")).toContainText(
        "JPG under 120 KB",
      );
      await page.getByText("Yes, use this").click();
      await expect(page.locator(".flow-board summary")).toContainText("120 KB");
      await expect(page.locator(".agent-question")).toHaveCount(0);
    },
  );
}
test("an unclear model reply asks before switching to a quick command", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({ prompt: async () => "[]", destroy() {} }),
      },
    }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On-device AI" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("File instructions").fill("Resize to 675px");
  await page.getByLabel("Plan request").click();
  await expect(page.getByRole("alert")).toContainText("possible match");
  await expect(page.locator(".flow-board summary")).toHaveCount(0);
  await page.getByText("Yes, use this").click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("675");
});

test("centered planning can be closed before a late model response", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({
          prompt: () =>
            new Promise((resolve) => {
              (window as any).reply = () => resolve('[{"id":"zip","p":{}}]');
            }),
          destroy() {},
        }),
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On-device AI" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: /Tool Suites/ }).click();
  await page.getByRole("button", { name: "Use Student & Applicant" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "student");
  await page.getByLabel("File instructions").fill("Zip my files");
  await page.getByLabel("Plan request").click();
  const board = page.locator(".flow-board");
  await expect(board.getByRole("status")).toContainText("Matching");
  expect(
    await board
      .locator("h2")
      .evaluate((el) => getComputedStyle(el, "::before").backgroundColor),
  ).toBe("rgb(255, 235, 85)");
  await expect(page.locator(".assistant-heading img")).toHaveCSS(
    "background-color",
    "rgb(255, 235, 85)",
  );
  expect(
    await board.locator(".workflow").evaluate((el) => {
      const style = getComputedStyle(el);
      const sample = document.createElement("span");
      sample.style.color = "var(--scroll-thumb)";
      el.append(sample);
      const matches = style.scrollbarColor.startsWith(
        getComputedStyle(sample).color,
      );
      sample.remove();
      return matches;
    }),
  ).toBe(true);
  await page.waitForTimeout(1250);
  await page.screenshot({ path: test.info().outputPath("planning.png") });
  const title = await board.getByRole("heading").boundingBox();
  const box = await board.boundingBox();
  expect(
    Math.abs(title!.x + title!.width / 2 - box!.x - box!.width / 2),
  ).toBeLessThan(3);
  await board.getByRole("button", { name: "Close" }).click();
  await page.evaluate(() => (window as any).reply());
  await expect(board).toHaveCount(0);
  await expect(page.getByLabel("Plan request")).toBeEnabled();
});
