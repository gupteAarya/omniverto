import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import worker from "../worker/index";
import { parse } from "../src/agent";
import { conflict, integrate } from "../src/workflow";
import { step } from "../src/tools";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", { value: undefined }),
  );
  await page.goto("/");
});
async function ask(page: Page, request: string) {
  await page.getByLabel("File instructions").fill(request);
  await page.getByLabel("Plan request").click();
  await expect(page.getByLabel("Plan request")).toBeEnabled();
}
async function attach(page: Page) {
  const buffer = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 180;
      c.getContext("2d")!.fillRect(0, 0, 320, 180);
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  await page
    .locator("[type=file]")
    .setInputFiles({ name: "source.png", mimeType: "image/png", buffer });
  return buffer;
}
test("follow-ups preserve manual edits, update the target and support undo and redo", async ({
  page,
}) => {
  await attach(page);
  await ask(page, "Compres these images to under 500 KB each");
  await expect(page.getByText(/320 × 180/).first()).toBeVisible();
  await page.locator(".flow-board").getByLabel("Image format").click();
  await page.getByRole("option", { name: "webp" }).click();
  await ask(page, "Also resize them to 1080px and zip everything");
  const nodes = page.locator(".flow-board summary");
  await expect(nodes).toHaveCount(3);
  await expect(nodes.first()).toContainText("1080");
  await expect(nodes.last()).toContainText("Create ZIP");
  await ask(page, "Actually make that 200 KB");
  await expect(page.locator(".step.changed")).toContainText("200 KB");
  await expect(
    page.locator(".flow-board").getByLabel("Image format"),
  ).toHaveText("webp");
  await expect(page.getByRole("log")).toContainText("500 KB → 200 KB");
  await page.screenshot({ path: test.info().outputPath("conversation.png") });
  await page.getByLabel("Undo", { exact: true }).click();
  await expect(page.getByLabel("Maximum KB")).toHaveValue("500");
  await page.getByLabel("Redo", { exact: true }).click();
  await expect(page.getByLabel("Maximum KB")).toHaveValue("200");
  await ask(page, "move step 2 before step 1");
  await expect(nodes.first()).toContainText("Compress");
  await ask(page, "remove zip");
  await expect(nodes).toHaveCount(2);
  await page.getByLabel("Collapse assistant").click();
  await expect(page.getByRole("log")).toBeHidden();
  await page.getByLabel("Expand assistant").click();
  await expect(page.getByRole("log")).toContainText("remove zip");
});
test("skip preserves the original bytes and the results show actual totals", async ({
  page,
}) => {
  const input = await attach(page);
  await ask(page, "compress to 500 KB");
  await page.getByRole("button", { name: "Skip them" }).click();
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator(".outcome")).toContainText("1 file ready");
  const download = page.waitForEvent("download");
  await page.locator("a[download]").click();
  const saved = await download;
  expect(saved.suggestedFilename()).toEqual("source.png");
  expect(readFileSync(await saved.path())).toEqual(input);
  await page.getByText("Compress further").click();
  await expect(page.getByLabel("Maximum KB")).toHaveValue("375");
});
test("incompatible manual step can be repaired without losing its width", async ({
  page,
}) => {
  await page.locator("[type=file]").setInputFiles({
    name: "clip.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("metadata only"),
  });
  await ask(page, "compress to 1.5 MB");
  await expect(page.getByLabel("Maximum KB")).toHaveValue("1500");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("option", { name: "Resize image", exact: true }).click();
  await page.getByLabel("Width (px)").fill("640");
  await expect(
    page.getByRole("button", { name: "Run all steps" }),
  ).toBeDisabled();
  await page.getByText("Use Resize video").click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("640");
  await expect(
    page.getByRole("button", { name: "Run all steps" }),
  ).toBeEnabled();
});
test("phone conversation expands and returns to the editable board", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await attach(page);
  await ask(page, "resize to 420px");
  await page.getByLabel("Expand assistant").click();
  await ask(page, "add zip");
  await expect(page.getByRole("log")).toContainText("420px");
  await expect(page.getByRole("log")).toContainText("Added Create ZIP");
  await page.screenshot({ path: test.info().outputPath("mobile.png") });
  await page.getByLabel("Collapse assistant").click();
  await expect(page.locator(".flow-board summary")).toHaveCount(2);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
});
test("planning follows output types across clauses and rejects mixed batches", () => {
  const video = new File([], "clip.mov");
  const image = new File([], "image.png");
  expect(
    parse("extract audio then compress to 2 MB and zip", [video]).map(
      (s) => s.id,
    ),
  ).toEqual(["vAudio", "aCompress", "zip"]);
  expect(parse("turn this into a gif", [video]).map((s) => s.id)).toEqual([
    "vFrames",
    "gif",
  ]);
  expect(conflict([video, image], [step("resize")])?.reason).toContain(
    "Separate",
  );
  expect(integrate([step("zip")], [step("resize")], "resize")[0].id).toBe(
    "resize",
  );
});
test("optional worker limits origins, validates model replies and omits extra fields", async () => {
  const origin = "https://example.test";
  const request = (from = origin) =>
    new Request("https://planner.test", {
      method: "POST",
      headers: {
        Origin: from,
        "Content-Type": "application/json",
        "Content-Length": "140",
      },
      body: JSON.stringify({
        prompt: "archive my images",
        kinds: ["image"],
        filename: "private.png",
      }),
    });
  let id = "zip";
  const env = {
    APP_ORIGIN: origin,
    AI: {
      run: async (_id: string, payload: unknown) => {
        expect(JSON.stringify(payload)).not.toContain("private.png");
        return { response: { steps: [{ id, p: {} }] } };
      },
    },
  };
  expect((await worker.fetch(request("https://other.test"), env)).status).toBe(
    403,
  );
  const result = await worker.fetch(request(), env);
  expect((await result.json()).steps[0].id).toBe("zip");
  id = "invalid";
  expect((await worker.fetch(request(), env)).status).toBe(503);
});

test("size errors identify the file and offer a reversible edit", async ({
  page,
}) => {
  await attach(page);
  await ask(page, "Compress to 500 KB");
  await page.getByLabel("Minimum KB").fill("600");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.getByRole("alert")).toContainText("source.png");
  await page.getByRole("button", { name: "Try 750 KB" }).click();
  await expect(page.getByLabel("Maximum KB")).toHaveValue("750");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Undo", { exact: true }).click();
  await expect(page.getByLabel("Maximum KB")).toHaveValue("500");
});

test("batch results download directly as ZIP without replacing individual files", async ({
  page,
}) => {
  const input = await attach(page);
  await page
    .locator("[type=file]")
    .setInputFiles({ name: "two.png", mimeType: "image/png", buffer: input });
  await ask(page, "Convert to JPG");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator(".outcome")).toContainText("2 files ready");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  const saved = await download;
  expect(
    readFileSync(await saved.path())
      .subarray(0, 2)
      .toString(),
  ).toBe("PK");
  await expect(page.locator("a[download]")).toHaveCount(2);
});
test("specific field edits keep other steps and settings unchanged", async ({
  page,
}) => {
  await ask(page, "Resize to 700px then convert to webp");
  await ask(page, "step 2 quality to 72%");
  await expect(page.getByLabel("Output quality")).toHaveValue("72");
  await ask(page, "use jpg instead");
  await expect(page.getByLabel("Output quality")).toHaveValue("72");
  await expect(page.getByLabel("Output format")).toHaveText("jpg");
  await expect(page.getByLabel("Width (px)")).toHaveValue("700");
});
test("new local commands build compatible steps and retain settings", () => {
  const track = new File([], "music.mp3");
  expect(parse("fade out over 2 seconds", [track])).toEqual([
    step("aFade", { fadeIn: "0", fadeOut: "2" }),
  ]);
  const image = new File([], "example.png");
  const pdf = new File([], "example.pdf");
  const clip = new File([], "example.mp4");
  expect(parse("change to 300 DPI then invert colors", [image])).toEqual([
    step("dpi", { dpi: "300" }),
    step("invert"),
  ]);
  expect(parse("make this PDF searchable", [pdf])).toEqual([
    step("searchable"),
  ]);
  expect(parse("extract text from PDF", [pdf])).toEqual([step("text")]);
  expect(parse("video to image sequence", [clip])).toEqual([step("vFrames")]);
  expect(parse("convert this to PDF/A", [pdf])).toEqual([step("pdfA")]);
  expect(parse("make a password-protected ZIP", [pdf])).toEqual([
    step("secureZip"),
  ]);
  expect(parse("extract embedded images", [pdf])).toEqual([step("embedded")]);
});

test("changing suites updates compatible next steps without replacing a plan", async ({
  page,
}) => {
  await attach(page);
  await ask(page, "resize to 400px");
  const steps = page.locator(".flow-board summary");
  await expect(steps).toHaveCount(1);
  await page.getByRole("button", { name: /Tool Suites/ }).click();
  await page.getByRole("button", { name: "Use Developer" }).click();
  const ideas = page.locator(".request-rail .quick-edits");
  await expect(ideas.getByRole("button").first()).toHaveText(
    "Favicon generator",
  );
  await ideas.getByRole("button", { name: "Favicon generator" }).click();
  await expect(steps).toHaveCount(2);
  await expect(steps.first()).toContainText("400");
  await expect(steps.last()).toContainText("Favicon generator");
});
