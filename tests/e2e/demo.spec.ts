import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { expect, test, type Locator } from "@playwright/test";

async function showClick(control: Locator) {
  await control.hover();
  await pause(350);
  await control.click();
}

test("records the production paste-to-copy workflow", async ({ browser, baseURL }, testInfo) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    recordVideo: { dir: testInfo.outputPath("video"), size: { width: 1440, height: 900 } },
  });

  const page = await context.newPage();
  const recording = page.video();
  const example = "Build a modern website quickly.";

  try {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /turn a client request/i })).toBeVisible();
    await pause(2200);

    const request = page.getByRole("textbox", { name: "Client request" });
    await request.click();
    await request.pressSequentially(example, { delay: 45 });
    await pause(1300);
    await showClick(page.getByRole("button", { name: "Review request" }));

    const websiteSource = page.getByRole("button", { name: /show source for website$/i });
    const activeQuote = page.locator('mark[aria-current="true"]');
    await expect(websiteSource).toBeVisible();
    await pause(1700);
    await showClick(websiteSource);
    await expect(activeQuote).toHaveText("website");
    await pause(2300);
    await showClick(page.getByRole("button", { name: /show source for modern/i }));
    await expect(activeQuote).toHaveText("modern");
    await pause(2600);

    await showClick(page.getByRole("tab", { name: "Brief" }));
    const brief = page.getByRole("textbox", { name: "Brief draft" });
    const deliverable = page.getByRole("textbox", { name: "Deliverable 1", exact: true });
    await expect(deliverable).toHaveValue(/website/i);
    await pause(1900);
    await brief.fill("Create a website. Confirm pages, visual references and a launch date with the client.");
    await deliverable.click();
    await deliverable.fill("Website build");
    await pause(1800);
    await showClick(page.getByRole("button", { name: "Copy brief" }));
    await expect(page.getByText("Brief copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Website build");
    await pause(2200);

    const questions = page.getByRole("tab", { name: "Questions" });
    await showClick(questions);
    const firstQuestion = page.getByRole("textbox", { name: "Question 1", exact: true });
    const secondQuestion = page.getByRole("textbox", { name: "Question 2", exact: true });
    await expect(firstQuestion).toHaveValue(/pages|features|scope/i);
    await expect(secondQuestion).toHaveValue(/date|deadline|launch/i);
    await pause(2400);
    await showClick(page.getByRole("button", { name: "Move question 1 down" }));
    await expect(firstQuestion).toHaveValue(/date|deadline|launch/i);
    await pause(1800);
    await showClick(page.getByRole("combobox", { name: "Export format" }));
    await showClick(page.getByRole("option", { name: "Markdown" }));
    await showClick(page.getByRole("button", { name: "Copy questions" }));
    await expect(page.getByText("Questions copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^# /);
    await pause(3200);

    await page.reload();
    await expect(questions).toHaveAttribute("aria-selected", "true");
    await expect(firstQuestion).toHaveValue(/date|deadline|launch/i);
    await pause(2400);
  } finally {
    await context.close();
  }

  if (!recording) throw new Error("Playwright did not produce a workflow recording.");
  execFileSync(process.env.BRIEFREADY_FFMPEG_PATH || "ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-i", await recording.path(),
    "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    resolve("submission/demo.mp4"),
  ], { stdio: "inherit" });
});
