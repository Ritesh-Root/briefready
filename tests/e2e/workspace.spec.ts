import { expect, test } from "@playwright/test";
import fixtures from "../fixtures/requests.json";

test("reviews a fresh request, edits both outputs, copies them and restores the draft", async ({ page, isMobile }) => {
  await page.goto("/");
  const clientRequest = page.getByRole("textbox", { name: "Client request" });
  await clientRequest.fill(fixtures.maskedContact.request);
  await page.getByRole("button", { name: "Review request" }).click();

  const findingsTab = page.getByRole("tab", { name: "Findings" });
  await expect(findingsTab).toBeVisible();
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Missing", { exact: true }).first()).toBeVisible();
  const sourceAction = page.getByRole("button", { name: /^Show source for / }).first();
  await expect(sourceAction).toBeVisible();
  if (isMobile) {
    await sourceAction.tap();
  } else {
    await sourceAction.focus();
    await page.keyboard.press("Enter");
  }
  const activeQuote = page.locator('mark[aria-current="true"]');
  await expect(activeQuote.first()).toBeVisible();
  expect(fixtures.maskedContact.request).toContain(await activeQuote.first().innerText());

  await page.getByRole("tab", { name: "Brief" }).click();
  const brief = page.getByRole("textbox", { name: "Brief draft" });
  const firstDeliverable = page.getByRole("textbox", { name: "Deliverable 1", exact: true });
  await expect(firstDeliverable).not.toHaveValue("");
  await brief.fill("Create the bakery website after the open decisions are resolved.");
  await firstDeliverable.fill("Bakery website and contact form");
  await page.getByRole("button", { name: "Copy brief" }).click();
  const plainBrief = await page.evaluate(() => navigator.clipboard.readText());
  expect(plainBrief).toContain("Create the bakery website");
  expect(plainBrief).toContain("Bakery website and contact form");

  await page.getByRole("tab", { name: "Questions" }).click();
  const firstQuestion = page.getByRole("textbox", { name: "Question 1", exact: true });
  const secondQuestion = page.getByRole("textbox", { name: "Question 2", exact: true });
  const questionToMove = await secondQuestion.inputValue();
  await firstQuestion.fill("Which pages should launch first?");
  await page.getByRole("button", { name: "Move question 1 down" }).click();
  await expect(firstQuestion).toHaveValue(questionToMove);
  await expect(secondQuestion).toHaveValue("Which pages should launch first?");
  await page.getByRole("combobox", { name: "Export format" }).click();
  await page.getByRole("option", { name: "Markdown" }).click();
  await page.getByRole("button", { name: "Copy questions" }).click();
  const markdown = await page.evaluate(() => navigator.clipboard.readText());
  expect(markdown).toMatch(/^#+(?: .*\S)/m);
  expect(markdown.indexOf(questionToMove)).toBeGreaterThan(-1);
  expect(markdown.indexOf("Which pages should launch first?")).toBeGreaterThan(markdown.indexOf(questionToMove));

  await page.reload();
  await expect(clientRequest).toHaveValue(fixtures.maskedContact.request);
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(brief).toHaveValue("Create the bakery website after the open decisions are resolved.");
  await expect(firstDeliverable).toHaveValue("Bakery website and contact form");
  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(secondQuestion).toHaveValue("Which pages should launch first?");

  await page.getByRole("button", { name: "Clear draft" }).click();
  await expect(clientRequest).toHaveValue("");
  await page.reload();
  await expect(clientRequest).toHaveValue("");
  await expect(findingsTab).toBeHidden();
});

test("the Round 1 example exposes the vague terms and puts scope before deadline", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try example" }).click();
  await expect(page.getByRole("textbox", { name: "Client request" })).toHaveValue(fixtures.roundOne.request);
  const reviewButton = page.getByRole("button", { name: "Review request" });
  await reviewButton.click();
  await expect(page.getByText("Unclear", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /show source for.*modern/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /show source for.*quickly/i })).toBeVisible();
  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByRole("textbox", { name: "Question 1", exact: true })).toHaveValue(/pages|features|scope/i);
  await expect(page.getByRole("textbox", { name: "Question 2", exact: true })).toHaveValue(/date|deadline|launch/i);
});

test("masks contact details before transmission and keeps the original request readable", async ({ page }) => {
  await page.goto("/");
  const { request, details } = fixtures.maskedContact;
  await page.getByRole("textbox", { name: "Client request" }).fill(request);
  await page.getByRole("checkbox", { name: "Mask contact details" }).check();
  const outbound = page.waitForRequest((candidate) =>
    new URL(candidate.url()).pathname === "/api/review" && candidate.method() === "POST",
  );
  await page.getByRole("button", { name: "Review request" }).click();
  const transmitted = (await outbound).postDataJSON().request;
  expect(transmitted).toContain("Build a website with a contact form.");
  for (const detail of details) {
    expect(transmitted).not.toContain(detail);
  }

  await expect(page.getByRole("heading", { name: "Original request" })).toBeVisible();
  for (const detail of details) {
    await expect(page.getByText(detail, { exact: false }).last()).toBeVisible();
  }
});
