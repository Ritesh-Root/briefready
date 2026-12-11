import type { Evidence, Review } from "../review/schema";

const emailPattern = /[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\p{N}](?:[\p{L}\p{N}-]*\.)+[\p{L}]{2,}/gu;
const phonePattern = /(?<![\p{L}\p{N}])(?:\+\d{1,3}[ \t.-]?)?(?:(?:\(\d{2,5}\)|\d{2,5})[ \t.-]?\d{2,5}[ \t.-]?\d{3,5}|\d{3}[.-]\d{4})(?![\p{L}\p{N}])/gu;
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
  const contacts = [
    ...Array.from(original.matchAll(emailPattern), match => ({ match, substitute: "[mail]" })),
    ...Array.from(original.matchAll(phonePattern))
      .filter(match => {
        const digits = match[0].replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15 && !datePattern.test(match[0]);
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
  return {
    ...review,
    findings: review.findings.map(finding => {
      if (!finding.evidence) return finding;
      const evidence = restoreEvidence(original, masked, finding.evidence);
      return {
        ...finding,
        status: !evidence && finding.status === "confirmed" ? "unclear" : finding.status,
        evidence,
      };
    }),
  };
}
