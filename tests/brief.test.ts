import { describe, expect, it } from "vitest";
import { draftDeliverables, exportBrief, exportQuestions } from "../lib/review/brief";
import { reviewSchema } from "../lib/review/schema";
import example from "./fixtures/example-response.json";

describe("brief and question export", () => {
  it("uses only confirmed source evidence for generated checklist entries", () => {
    const review = reviewSchema.parse(example);
    const ids = new Set(review.findings.map(finding => finding.id));
    expect(draftDeliverables(review.findings, ids)).toEqual([
      { id: "website", text: "website", checked: false },
    ]);
  });

  it.each(["text", "markdown"] as const)("exports edited brief text and checklist state as %s", format => {
    const review = reviewSchema.parse(example);
    review.brief = "Build the approved site first.";
    review.deliverables[0] = { id: "website", text: "Contact form", checked: true };
    review.deliverables.push({ id: "menu", text: "Menu page", checked: false });
    const result = exportBrief(review, format);
    expect(result).toContain("Build the approved site first.");
    expect(result).toContain("- [x] Contact form");
    expect(result).toContain("- [ ] Menu page");
    expect(result.startsWith("# ")).toBe(format === "markdown");
  });

  it("preserves edited question order and explains why each question matters", () => {
    const review = reviewSchema.parse(example);
    review.questions.reverse();
    review.questions[0].text = "Which date should appear in [milestones]?";
    const result = exportQuestions(review, "markdown");
    expect(result).toContain("1. Which date should appear in \\[milestones\\]?");
    expect(result).toContain(review.questions[0].reason);
    expect(result).toContain(`2. ${review.questions[1].text}`);
  });
});
