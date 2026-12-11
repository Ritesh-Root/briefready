import { describe, expect, it } from "vitest";
import { inspectEvidence, verifyEvidence } from "../lib/review/evidence";

describe("evidence verification", () => {
  it("uses the exact UTF-16 offsets in the original source", () => {
    const request = "💬 Build a modern Website.\r\nInclude a menu.";
    expect(verifyEvidence(request, "Website")).toEqual({ quote: "Website", start: 18, end: 25 });
    expect(verifyEvidence(request, "website")).toBeNull();
  });

  it("rejects word fragments, missing quotes and ambiguous repetitions", () => {
    expect(verifyEvidence("A website with payments", "payment")).toBeNull();
    expect(verifyEvidence("Include payments", "billing")).toBeNull();
    expect(verifyEvidence("Payments are expensive. Payments might be deferred.", "Payments")).toBeNull();
    expect(verifyEvidence("A website", " ")).toBeNull();
  });

  it.each([
    ["We don’t need payments.", "payments", "excluded", "We don’t need payments"],
    ["If the budget permits, please add payments.", "payments", "conditional", "If the budget permits, please add payments"],
    ["We want payments, but only if approved.", "payments", "conditional", "We want payments, but only if approved"],
    ["Payments won’t be needed.", "Payments", "excluded", "Payments won’t be needed"],
    ["Payments are currently out of scope.", "Payments", "excluded", "Payments are currently out of scope"],
    ["Payments are out of scope; include a contact form.", "Payments", "excluded", "Payments are out of scope"],
    ["Out of scope:\n- accounts\n- payments", "payments", "excluded", "Out of scope:\n- accounts\n- payments"],
    ["Optional extras:\n- payments", "payments", "conditional", "Optional extras:\n- payments"],
    ["We do not need payments, include a contact form.", "contact form", null, "contact form"],
    ["Include a contact form and no payments.", "contact form", null, "contact form"],
    ["Include a contact form but no payments.", "payments", "excluded", "no payments"],
  ])("retains the context of %s", (request, quote, qualification, expected) => {
    const source = verifyEvidence(request, quote);
    expect(source).not.toBeNull();
    if (!source) return;
    const checked = inspectEvidence(request, source);
    expect(checked.qualification).toBe(qualification);
    expect(checked.evidence.quote).toBe(expected);
    expect(request.slice(checked.evidence.start, checked.evidence.end)).toBe(expected);
  });
});
