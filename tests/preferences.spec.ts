import { expect, test } from "@playwright/test";

test("preferences survive reload and control motion and local AI", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: { availability: async () => "available" },
    }),
  );
  await page.goto("/");
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  await settings.click();
  for (const label of ["On-device AI", "Moving tool grid", "Input glow"])
    await page.getByRole("switch", { name: label }).uncheck();
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("data-glow", "off");
  await settings.click();
  await expect(page.getByRole("switch", { checked: false })).toHaveCount(4);
  await page.getByRole("button", { name: "Recents" }).click();
  await expect(page.getByText("No recent files yet")).toBeVisible();
  await page.getByRole("button", { name: "Browse tools" }).click();
  await expect(
    page.getByRole("textbox", { name: "Search all tools" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Chrome extension" }).click();
  const guide = page.getByRole("dialog", { name: "Chrome extension" });
  for (let i = 0; i < 4; i++)
    await guide
      .locator(".guide-bottom")
      .getByRole("button", { name: "Next", exact: true })
      .click();
  await expect(guide).toContainText("Click Load unpacked");
});

test("home drift pauses over a card, resumes on leave and respects reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  const grid = page.locator(".home-tools");
  const offset = () => grid.evaluate((el) => el.scrollTop);
  await expect.poll(offset).toBeGreaterThan(4);
  const point = await page.evaluate(() => {
    for (let y = innerHeight - 30; y > innerHeight / 2; y -= 10) {
      if (document.elementFromPoint(80, y)?.closest(".tile")) return y;
    }
    throw new Error("No exposed tool");
  });
  await page.mouse.move(80, point);
  await page.waitForTimeout(550);
  const stopped = await offset();
  await page.waitForTimeout(250);
  expect(await offset()).toBe(stopped);
  await page.mouse.move(0, 0);
  await expect.poll(offset).toBeGreaterThan(stopped + 2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(100);
  const reduced = await offset();
  await page.waitForTimeout(250);
  expect(await offset()).toBe(reduced);
});

test("a finished file can be previewed, downloaded and cleared from Recents", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search all tools" })
    .fill("generate qr");
  await page.locator("[data-tool=qr]").click();
  await page.locator(".fields input").first().fill("Recents sample");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator(".output a[download]")).toBeVisible();
  await page.getByRole("button", { name: "Recents", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.locator(".recent-row a[download]").click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await page.locator(".recent-file").click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Clear list" }).click();
  await expect(page.getByText("No recent files yet")).toBeVisible();
});

test("home drift reverses at both ends of the list", async ({ page }) => {
  await page.goto("/");
  const grid = page.locator(".home-tools");
  await page.mouse.move(0, 0);
  const limit = await grid.evaluate(
    (el) => (el.scrollTop = el.scrollHeight - el.clientHeight),
  );
  await expect
    .poll(() => grid.evaluate((el) => el.scrollTop))
    .toBeLessThan(limit - 2);
  await grid.evaluate((el) => (el.scrollTop = 0));
  await expect
    .poll(() => grid.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(2);
});

for (const accept of [true, false]) {
  test(
    "frequent All tools visitors can " +
      (accept ? "change their start page" : "keep Home without another prompt"),
    async ({ page }) => {
      await page.setViewportSize(
        accept ? { width: 1280, height: 780 } : { width: 320, height: 568 },
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      const tools = page.getByRole("button", {
        name: "All tools",
        exact: true,
      });
      const home = page.getByRole("button", { name: "Home", exact: true });
      const prompt = page.getByRole("group", { name: "Start page" });
      await page.goto("/");
      for (let visit = 1; visit <= 3; visit++) {
        await expect(home).toHaveAttribute("aria-current", "page");
        await tools.click();
        await expect(tools).toHaveAttribute("aria-current", "page");
        if (visit < 3) {
          await home.click();
          await tools.click();
          await expect(prompt).toHaveCount(0);
          await page.reload();
        }
      }
      await expect(prompt).toBeInViewport({ ratio: 1 });
      await expect(
        page.getByRole("textbox", { name: "Search all tools" }),
      ).toBeInViewport();
      await page.screenshot({ path: test.info().outputPath("prompt.png") });
      await prompt
        .getByRole("button", {
          name: accept ? "Yes, open All tools" : "Keep Home",
        })
        .click();
      await expect(prompt).toHaveCount(0);
      await page.reload();
      await expect(accept ? tools : home).toHaveAttribute(
        "aria-current",
        "page",
      );
      await tools.click();
      await expect(prompt).toHaveCount(0);
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const toggle = page.getByRole("switch", {
        name: "Open All tools by default",
      });
      await expect(toggle).toBeChecked({ checked: accept });
      await toggle.setChecked(!accept);
      await page.reload();
      await expect(accept ? home : tools).toHaveAttribute(
        "aria-current",
        "page",
      );
    },
  );
}
test("visits older than a week don't trigger the All tools prompt", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "omniverto.tools-visits",
      JSON.stringify([Date.now() - 8 * 86400000, Date.now() - 5000]),
    ),
  );
  await page.getByRole("button", { name: "All tools", exact: true }).click();
  await expect(page.getByRole("group", { name: "Start page" })).toHaveCount(0);
});

test("leaving the start page suggestion unanswered keeps Home and dismisses it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "omniverto.tools-visits",
      JSON.stringify([Date.now() - 80000, Date.now() - 5000]),
    ),
  );
  const tools = page.getByRole("button", { name: "All tools", exact: true });
  const home = page.getByRole("button", { name: "Home", exact: true });
  const prompt = page.getByRole("group", { name: "Start page" });
  await tools.click();
  await expect(prompt).toBeVisible();
  await home.click();
  await tools.click();
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await expect(home).toHaveAttribute("aria-current", "page");
  await tools.click();
  await expect(prompt).toHaveCount(0);
});
