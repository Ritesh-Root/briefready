import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../lib/review/analyze";
import { reviewSchema } from "../lib/review/schema";
import fixtures from "./fixtures/requests.json";

const reviewCases = [
  fixtures.roundOne,
  fixtures.detailedWebsite,
  fixtures.conditionalFeature,
  fixtures.excludedFeature,
  fixtures.brandDesign,
];

describe("Round 2 request acceptance", () => {
  it.each(reviewCases)("grounds findings in the original text of $request", (fixture) => {
    const review = reviewSchema.parse(analyzeRequest({ request: fixture.request }));
    expect(review.projectType).toBe(fixture.projectType);
    expect(review.mode).toBe("rules-only");

    for (const finding of review.findings) {
      if (finding.status === "missing") {
        expect(finding.evidence).toBeNull();
        expect(finding.reason.trim()).not.toBe("");
        continue;
      }

      const evidence = finding.evidence;
      expect(evidence).not.toBeNull();
      if (evidence) {
        expect(fixture.request.slice(evidence.start, evidence.end)).toBe(evidence.quote);
      }
    }

    const confirmedQuotes = review.findings
      .filter((finding) => finding.status === "confirmed")
      .map(({ evidence }) => evidence?.quote.toLowerCase())
      .join("\n");
    for (const confirmed of fixture.confirmed) {
      expect(confirmedQuotes).toContain(confirmed.toLowerCase());
    }
  });

  it("confirms the website, flags vague wording, and starts with scope and deadline", () => {
    const fixture = fixtures.roundOne;
    const review = analyzeRequest({ request: fixture.request });
    const unclearQuotes = review.findings
      .filter((finding) => finding.status === "unclear")
      .map(({ evidence }) => evidence?.quote.toLowerCase())
      .join("\n");

    for (const unclear of fixture.unclear) {
      expect(unclearQuotes).toContain(unclear);
    }

    expect(review.questions[0]?.text).toMatch(/pages|features|scope/i);
    expect(review.questions[1]?.text).toMatch(/date|deadline|launch/i);
    expect(review.questions.every((question) => question.reason.trim().length > 0)).toBe(true);
  });

  it("leaves a stated deadline out of the clarification questions", () => {
    const review = analyzeRequest({ request: fixtures.detailedWebsite.request });
    expect(review.questions.map(({ text }) => text).join("\n")).not.toMatch(/date|deadline|launch/i);
  });

  it.each([fixtures.conditionalFeature, fixtures.excludedFeature])(
    "retains the qualification around $unconfirmed and keeps it out of the checklist",
    (fixture) => {
      const review = analyzeRequest({ request: fixture.request });
      const relevantFindings = review.findings.filter(({ evidence }) =>
        evidence?.quote.toLowerCase().includes(fixture.unconfirmed),
      );

      expect(relevantFindings.length).toBeGreaterThan(0);
      for (const finding of relevantFindings) {
        expect(finding.status).toBe("unclear");
        expect(finding.evidence?.quote).toContain(fixture.qualifier);
      }
      expect(review.deliverables.map(({ text }) => text.toLowerCase()).join("\n"))
        .not.toContain(fixture.unconfirmed);
    },
  );
});
