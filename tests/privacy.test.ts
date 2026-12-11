import { describe, expect, it } from "vitest";
import { maskContactDetails, restoreEvidence, restoreReviewEvidence } from "../lib/browser/privacy";
import example from "./fixtures/example-response.json";
import { reviewSchema } from "../lib/review/schema";

describe("contact masking", () => {
  it("masks formatted numbers and extensions while retaining dates", () => {
    const source = "Launch 2026-12-13. Call +44 (0)20 7946 0958 or 1 (415) 555-2671 ext 42. Email hello@example.net.";
    expect(maskContactDetails(source).text).toBe("Launch 2026-12-13. Call [tel] or [tel]. Email [mail].");
  });

  it("restores quotes spanning replacements and quotes after them", () => {
    const source = "☀️ Email hello@example.net or call 0044 7911 123456. Build a contact form.";
    const masked = maskContactDetails(source);
    for (const [quote, originalQuote] of [
      ["[mail] or call [tel]", "hello@example.net or call 0044 7911 123456"],
      ["Build a contact form.", "Build a contact form."],
    ]) {
      const start = masked.text.indexOf(quote);
      const originalStart = source.indexOf(originalQuote);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(restoreEvidence(source, masked, { quote, start, end: start + quote.length })).toEqual({
        quote: originalQuote,
        start: originalStart,
        end: originalStart + originalQuote.length,
      });
    }
  });

  it("rebuilds generated scope from restored original quotes and removes orphaned entries", () => {
    const source = "Build a contact form that emails service@example.net. Send alerts to +44 20 7946 0958.";
    const masked = maskContactDetails(source);
    const review = reviewSchema.parse({
      projectType: "website",
      mode: "gemini",
      findings: [
        {
          id: "contact-form",
          status: "confirmed",
          title: "Contact form",
          reason: "",
          evidence: { quote: "Build a contact form that emails [mail]", start: 0, end: masked.text.indexOf(".") },
        },
        {
          id: "alerts",
          status: "confirmed",
          title: "Alerts",
          reason: "",
          evidence: { quote: "Send alerts to [tel]", start: masked.text.indexOf("Send"), end: masked.text.length - 1 },
        },
      ],
      deliverables: [
        { id: "contact-form", text: "Build a contact form that emails [mail]", checked: false },
        { id: "orphaned", text: "Unsupported scope", checked: false },
      ],
      brief: "Build a contact form that emails [mail]. Send alerts to [tel].",
      questions: [],
    });

    const reviewWithOriginal = restoreReviewEvidence(source, masked, review);
    expect(reviewWithOriginal.deliverables).toEqual([
      { id: "contact-form", text: "Build a contact form that emails service@example.net", checked: false },
    ]);
    expect(reviewWithOriginal.brief).toContain("Build a contact form that emails service@example.net");
    expect(reviewWithOriginal.brief).toContain("Send alerts to +44 20 7946 0958");
    expect(reviewWithOriginal.brief).not.toMatch(/\[mail\]|\[tel\]|Unsupported scope/);
  });

  it("does not expose unsupported confirmed scope if a returned offset cannot be verified", () => {
    const source = "Build a modern website quickly.";
    const review = reviewSchema.parse(example);
    const confirmed = review.findings[0];
    if (!confirmed.evidence) throw new Error("The test fixture requires a confirmed quote.");
    confirmed.evidence.start -= 1;

    const restored = restoreReviewEvidence(source, maskContactDetails(source), review);
    expect(restored.findings[0]).toMatchObject({ status: "unclear", evidence: null });
    expect(restored.deliverables).toEqual([]);
    expect(restored.brief).not.toContain("Confirmed scope");
  });
});
