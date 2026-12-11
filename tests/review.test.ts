import { describe, expect, it } from "vitest";
import { analyzeRequest, proposalSchema } from "../lib/review/analyze";
import { reviewSchema } from "../lib/review/schema";

describe("review assembly", () => {
  it("resolves provided decisions without turning details into deliverables", () => {
    const request = "Build an app for students. Include attendance tracking and push notifications. Launch on August 15. Our budget is $4,000–$6,000. Use Android and iOS.";
    const result = reviewSchema.parse(analyzeRequest({ request }));
    expect(result.projectType).toBe("app");
    expect(result.findings).toContainEqual(expect.objectContaining({
      id: "budget", status: "confirmed", evidence: expect.objectContaining({ quote: "budget is $4,000–$6,000" }),
    }));
    expect(result.questions.map(question => question.id)).toEqual(["approval"]);
    expect(result.deliverables.map(item => item.text)).toEqual(["app", "attendance tracking", "push notifications"]);
  });

  it("honors the selected project type", () => {
    const result = analyzeRequest({ request: "Develop a concept for a campaign.", projectType: "design" });
    expect(result.projectType).toBe("design");
    expect(result.questions).toContainEqual(expect.objectContaining({ id: "files" }));
    expect(result.questions).not.toContainEqual(expect.objectContaining({ id: "channel" }));
  });

  it("preserves explicit exclusions for repeated features", () => {
    const result = analyzeRequest({
      request: "Build a website with payments as discussed. Correction: no online payments for this release.",
    }, {
      projectType: "website",
      findings: [{ kind: "deliverable", quote: "payments as discussed" }],
    });
    expect(result.findings).toContainEqual(expect.objectContaining({
      id: "payments", status: "unclear", evidence: expect.objectContaining({ quote: "Correction: no online payments for this release" }),
    }));
    expect(result.deliverables.map(item => item.text)).toEqual(["website"]);
  });

  it("incorporates verified Gemini scope and discards fabricated wording", () => {
    const result = analyzeRequest({
      request: "Build a website with a contributor leaderboard. Include prize redemption only if the organizer can fund it.",
    }, proposalSchema.parse({
      projectType: "website",
      findings: [
        { quote: "contributor leaderboard", kind: "deliverable" },
        { quote: "prize redemption", kind: "deliverable" },
        { quote: "support dashboard", kind: "deliverable" },
      ],
    }));

    expect(result.mode).toBe("gemini");
    expect(result.deliverables.map(item => item.text)).toEqual(["website", "contributor leaderboard"]);
    expect(result.findings).toContainEqual(expect.objectContaining({
      status: "unclear",
      evidence: expect.objectContaining({ quote: "Include prize redemption only if the organizer can fund it" }),
    }));
    expect(result.questions[0].id).toBe("scope");
    expect(result.questions[1].id).toBe("deadline");
    expect(JSON.stringify(result)).not.toContain("support dashboard");
  });

  it("keeps client-supplied references out of the checklist", () => {
    const result = analyzeRequest({ request: "Design a logo. Follow our existing brand guidelines." });
    expect(result.deliverables.map(item => item.text)).toEqual(["logo"]);
    expect(result.findings).toContainEqual(expect.objectContaining({ id: "direction", status: "confirmed" }));
  });
});
