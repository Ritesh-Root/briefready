import { draftBrief } from "../review/brief";
import type { Evidence, Review } from "../review/schema";

const emailPattern = /[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\p{N}](?:[\p{L}\p{N}-]*\.)+[\p{L}]{2,}/gu;
const phonePattern = /(?<![\p{L}\p{N}\p{Sc}])(?<number>(?:(?:\+\d{1,3}|00\d{1,3}|\d)[ \t.-]?(?:\(0\)[ \t.-]?)?)?(?:\(\d{2,5}\)|\d{2,5})[ \t.-]?\d{2,5}(?:[ \t.-]?\d{2,6})?)(?:[ \t]*(?:ext\.?|x)[ \t]*\d{1,6})?(?![\p{L}\p{N}])/giu;
const datePattern = /^(?:\d{4}[.-]\d{1,2}[.-]\d{1,2}|\d{1,2}[.-]\d{1,2}[.-]\d{2,4})$/;

type Replacement = {
  originalStart: number;
  originalEnd: number;
  maskedStart: number;
  maskedEnd: number;
};

export type MaskedRequest = {
  text: string;
  replacements: Replacement[];
};

export function maskContactDetails(original: string): MaskedRequest {
  const emails = Array.from(original.matchAll(emailPattern), match => ({ match, substitute: "[mail]" }));
  const phoneSearch = original.replace(emailPattern, email => "x".repeat(email.length));
  const contacts = [
    ...emails,
    ...Array.from(phoneSearch.matchAll(phonePattern))
      .filter(match => {
        const number = match.groups?.number ?? match[0];
        const digits = number.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15 && !datePattern.test(number);
      })
      .map(match => ({ match, substitute: "[tel]" })),
  ].sort((left, right) => left.match.index - right.match.index);

  const replacements: Replacement[] = [];
  let text = "";
  let cursor = 0;

  for (const { match, substitute } of contacts) {
    if (match.index < cursor) continue;

    text += original.slice(cursor, match.index);
    const maskedStart = text.length;
    text += substitute;
    cursor = match.index + match[0].length;
    replacements.push({
      originalStart: match.index,
      originalEnd: cursor,
      maskedStart,
      maskedEnd: text.length,
    });
  }

  return { text: text + original.slice(cursor), replacements };
}

function originalOffset(offset: number, replacements: Replacement[], edge: "start" | "end"): number {
  let shift = 0;

  for (const replacement of replacements) {
    if (offset <= replacement.maskedStart) return offset + shift;
    if (offset < replacement.maskedEnd) {
      return edge === "start" ? replacement.originalStart : replacement.originalEnd;
    }
    shift = replacement.originalEnd - replacement.maskedEnd;
  }

  return offset + shift;
}

export function restoreEvidence(
  original: string,
  masked: MaskedRequest,
  evidence: Evidence,
): Evidence | null {
  if (
    evidence.start >= evidence.end ||
    evidence.end > masked.text.length ||
    masked.text.slice(evidence.start, evidence.end) !== evidence.quote
  ) {
    return null;
  }

  const start = originalOffset(evidence.start, masked.replacements, "start");
  const end = originalOffset(evidence.end, masked.replacements, "end");
  return { start, end, quote: original.slice(start, end) };
}

export function restoreReviewEvidence(original: string, masked: MaskedRequest, review: Review): Review {
  const unverified = new Set<string>();
  const findings = review.findings.map(finding => {
    const evidence = finding.evidence ? restoreEvidence(original, masked, finding.evidence) : null;
    if (!evidence && finding.status === "confirmed") {
      unverified.add(finding.id);
      return { ...finding, status: "unclear" as const, evidence };
    }
    return { ...finding, evidence };
  });
  if (!unverified.size) return { ...review, findings };

  const deliverables = review.deliverables.filter(item => !unverified.has(item.id));
  return {
    ...review,
    findings,
    deliverables,
    brief: draftBrief(findings, new Set(deliverables.map(item => item.id))),
  };
}
