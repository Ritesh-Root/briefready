import { draftBrief, draftDeliverables } from "./brief";
import { inspectEvidence, verifyEvidence } from "./evidence";
import { applyRules, detectProjectType, qualificationFinding } from "./rules";
import { z } from "zod";
import { projectTypeSchema, type Evidence, type Finding, type Review, type ReviewInput } from "./schema";

export const proposalSchema = z.object({
  projectType: projectTypeSchema,
  findings: z.array(z.object({
    kind: z.enum(["deliverable", "requirement", "unclear"]),
    quote: z.string().min(1).max(500),
  })).max(20),
});

type Proposal = z.infer<typeof proposalSchema>;

function contains(outer: Evidence, inner: Evidence): boolean {
  return outer.start <= inner.start && outer.end >= inner.end;
}

function overlaps(left: Evidence, right: Evidence): boolean {
  return left.start < right.end && right.start < left.end;
}

function labelFor(quote: string): string {
  const label = quote.trim().replace(/\s+/g, " ").replace(/[.!?]$/, "");
  return label.length > 75 ? `${label.slice(0, 72).trimEnd()}…` : label;
}

export function analyzeRequest(input: ReviewInput, proposal?: Proposal): Review {
  const { request } = input;
  const projectType = input.projectType ?? detectProjectType(request) ?? proposal?.projectType ?? "other";
  const { findings, questions, deliverableIds, qualifiedPatterns } = applyRules(request, projectType);

  for (const [index, candidate] of (proposal?.findings ?? []).entries()) {
    const source = verifyEvidence(request, candidate.quote);
    if (!source) continue;

    const checked = inspectEvidence(request, source);
    const label = labelFor(source.quote);
    const id = `gemini-${index + 1}`;
    const existing = findings.find(finding => finding.evidence && finding.status === "unclear" && contains(finding.evidence, source));
    if (existing) continue;

    if (checked.qualification) {
      const finding = qualificationFinding(id, label, checked.evidence, checked.qualification);
      if (checked.qualification === "conditional") {
        questions.set(id, {
          id,
          text: `Who should confirm whether the condition for “${label}” is met?`,
          reason: "Establishes when to estimate or schedule the optional work.",
          priority: 27,
        });
      }
      findings.push(finding);
      continue;
    }

    if (candidate.kind === "deliverable" && qualifiedPatterns.some(pattern => pattern.test(source.quote))) continue;

    const duplicate = findings.some(finding => finding.evidence &&
      ((finding.status === "confirmed" && overlaps(finding.evidence, source)) ||
        contains(finding.evidence, source) || contains(source, finding.evidence)));
    if (duplicate) continue;

    const status = candidate.kind === "unclear" ? "unclear" : "confirmed";
    const finding: Finding = {
      id,
      title: label,
      status,
      reason: status === "confirmed"
        ? "The client names this item in the request."
        : "The quoted request leaves room for interpretation. Agree on specific criteria before estimating the work.",
      evidence: source,
    };
    findings.push(finding);
    if (candidate.kind === "deliverable") deliverableIds.add(id);
    if (candidate.kind === "unclear") {
      questions.set(id, {
        id,
        text: `What specific outcome should “${label}” describe?`,
        reason: "Gives both sides a concrete requirement to agree on.",
        priority: 45,
      });
    }
  }

  const statusOrder: Record<Finding["status"], number> = { confirmed: 0, unclear: 1, missing: 2 };
  findings.sort((left, right) =>
    statusOrder[left.status] - statusOrder[right.status] ||
    (left.evidence?.start ?? 0) - (right.evidence?.start ?? 0),
  );
  const rankedQuestions = [...questions.values()].sort((left, right) => left.priority - right.priority);
  return {
    projectType,
    mode: proposal ? "gemini" : "rules-only",
    findings,
    questions: rankedQuestions.map(({ id, text, reason }) => ({ id, text, reason })),
    brief: draftBrief(findings, deliverableIds),
    deliverables: draftDeliverables(findings, deliverableIds),
  };
}
