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
