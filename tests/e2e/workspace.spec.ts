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
  await expect(page.getByText("Brief copied.")).toBeVisible();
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
  await expect(page.getByText("Questions copied.")).toBeVisible();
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
  await expect(page.getByRole("textbox", { name: "Client request" })).toHaveValue(/^Build a modern website quickly\.?$/);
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
  await expect(page.locator("#review-source")).toHaveText(request);
});

test("requires original wording to confirm a finding and preserves manual brief edits", async ({ page }) => {
  const { request } = fixtures.detailedWebsite;
  const chosenWords = "neighborhood bakery";
  await page.goto("/");
  await page.getByRole("textbox", { name: "Client request" }).fill(request);
  await page.getByRole("button", { name: "Review request" }).click();

  await page.getByRole("tab", { name: "Brief" }).click();
  const brief = page.getByRole("textbox", { name: "Brief draft" });
  await brief.fill("A website for the neighborhood bakery.");
  await page.getByRole("tab", { name: "Findings" }).click();
  await page.getByRole("button", { name: "Add finding" }).click();
  await page.getByRole("textbox", { name: "Finding title" }).fill("Client organization");
  await page.getByRole("textbox", { name: "Why it matters" }).fill("Use copy that fits the bakery.");
  await page.getByRole("combobox", { name: "Finding status" }).click();
  await page.getByRole("option", { name: "Confirmed", exact: true }).click();

  const save = page.getByRole("button", { name: "Save finding" });
  await save.click();
  await expect(page.getByText("Select and use wording from the original request to confirm this finding.")).toBeVisible();

  const selection = page.getByRole("textbox", { name: "Select source text" });
  await selection.evaluate((element: HTMLTextAreaElement, text) => {
    const start = element.value.indexOf(text);
    element.focus();
    element.setSelectionRange(start, start + text.length);
  }, chosenWords);
  await page.getByRole("button", { name: "Use selected text" }).click();
  await save.click();
  await page.getByRole("button", { name: "Show source for Client organization" }).click();
  await expect(page.locator('mark[aria-current="true"]')).toHaveText(chosenWords);

  await page.getByRole("button", { name: "Edit Client organization" }).click();
  await page.getByRole("textbox", { name: "Finding title" }).fill("Bakery");
  await save.click();
  const remove = page.getByRole("button", { name: "Delete Bakery", exact: true });
  await remove.click();
  await expect(remove).toBeHidden();

  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(brief).toHaveValue("A website for the neighborhood bakery.");
});

test("manual confirmation preserves excluded and conditional source context", async ({ page }) => {
  const request = "Build a website, but we don’t need payments. Include bookings only if the budget allows.";
  await page.goto("/");
  await page.getByRole("textbox", { name: "Client request" }).fill(request);
  await page.getByRole("button", { name: "Review request" }).click();
  await expect(page.getByRole("tab", { name: "Findings" })).toBeVisible();

  for (const { phrase, clause, message } of [
    { phrase: "payments", clause: "we don’t need payments", message: "The client excludes this item." },
    { phrase: "bookings", clause: "Include bookings only if the budget allows", message: "This item depends on a condition." },
  ]) {
    await page.getByRole("button", { name: "Add finding" }).click();
    const editor = page.locator("form").filter({ has: page.getByRole("heading", { name: "New finding" }) });
    await editor.getByRole("textbox", { name: "Finding title" }).fill(`Manual ${phrase}`);
    await editor.getByRole("textbox", { name: "Why it matters" }).fill("Sets expectations for the project estimate.");
    await editor.getByRole("combobox", { name: "Finding status" }).click();
    await page.getByRole("option", { name: "Confirmed" }).click();

    const source = editor.getByRole("textbox", { name: "Select source text" });
    await source.evaluate((element, selection) => {
      const textarea = element as HTMLTextAreaElement;
      const start = textarea.value.indexOf(selection);
      textarea.focus();
      textarea.setSelectionRange(start, start + selection.length);
    }, phrase);
    await editor.getByRole("button", { name: "Use selected text" }).click();
    await expect(editor.getByText(`“${clause}”`)).toBeVisible();
    await expect(editor.getByText(message, { exact: false })).toBeVisible();
    await editor.getByRole("button", { name: "Save finding" }).click();
    await expect(editor.getByRole("alert")).toContainText("Choose Unclear");

    await editor.getByRole("combobox", { name: "Finding status" }).click();
    await page.getByRole("option", { name: "Unclear" }).click();
    await editor.getByRole("button", { name: "Save finding" }).click();
    const saved = page.getByRole("article").filter({ has: page.getByRole("heading", { name: `Manual ${phrase}` }) });
    await expect(saved.getByText(`“${clause}”`)).toBeVisible();
  }

  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByRole("textbox", { name: "Deliverable 1", exact: true })).toHaveValue(/website/i);
  await expect(page.getByRole("textbox", { name: "Deliverable 2", exact: true })).toHaveCount(0);
});
