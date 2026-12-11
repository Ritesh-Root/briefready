import type { Evidence } from "./schema";

const wordCharacter = /[\p{L}\p{N}_]/u;
const clauseBreak = /[!?;]+|\.(?=\s|$)|[\r\n]+|\s+(?:but(?!\s+(?:only|if|unless|when|after|once)\b)|however)\b[ ,]*|,\s*(?=(?:just|instead)\b)|((?:,|\band\b)\s+)(?=(?:please\s+)?(?:(?:we|you)\s+)?(?:need|want|require|include|add|build|create|design|provide|use)\b)/gi;
const conditional = /\b(?:if|unless|provided(?: that)?|depending on|subject to|maybe|perhaps|possibly|potentially|optional|would be nice|nice[- ]to[- ]have|contingent on|pending|only (?:if|after|when|once)|(?:can|could) (?:wait|(?:add|include|consider) later)|(?:in|for) (?:a |the )?(?:later|future) (?:phase|release|version)|tentative(?:ly)?|aim(?:ing)? (?:for|to)|to be (?:decided|confirmed|approved)|tbd|consider(?:ing)? whether)\b/i;
const exclusion = /\b(?:no|not(?!\s+only\b)|never|without|skip|exclude(?:d|s)?|exclusions?|omit(?:ted)?|avoid|drop|defer(?:red)?|out of scope|outside (?:the )?scope|off the table|unnecessary|(?:do|does|did|ca|could|would|should|wo|is|are|was|were|must|need|have)n['’]t)\b/i;
const exclusionAfter = /^\s*[,\-–—:]?\s*(?:(?:feature|functionality|support|integration|option)\s+)?(?:(?:is|are|was|were|will be|should be|must be)\s+)?(?:(?:currently|explicitly|definitely|strictly)\s+)?(?:not(?!\s+only\b)|never|excluded|omitted|deferred|out of scope|outside (?:the )?scope|off the table|unnecessary|(?:is|are|was|were|do|does|did|wo|should|must)n['’]t)\b/i;
const newItem = /(?:,|\b(?:and|or)\b)\s*(?=(?:no|not|never|without|skip|exclude|omit|avoid|drop|defer|(?:we\s+)?(?:do|does|did|can|could|would|should|will|is|are|was|were|must|need|have)(?:n['’]t|\s+not))\b)/i;
const unrelatedSuffix = /(?:,|\b(?:and|or)\b)\s*(?=(?:we|you|they|our|my|the|a|also|please|include|add|build|create|provide|use)\b)/i;
const listMarker = /^\s*(?:[-*•]|\d+[.)])\s+/;
const qualificationHeading = /^(?:no(?:\s+need\s+for)?|exclusions?|excluded(?: (?:features|items))?|out of scope|not in scope|optional(?: (?:extras|features|items))?|(?:later|future) (?:phase|release|features)|(?:later|deferred)|if\b[^:]*|only if\b[^:]*|subject to\b[^:]*)\s*:\s*$/i;

export type Qualification = "excluded" | "conditional";

export function evidenceAt(request: string, start: number, end: number): Evidence {
  return { quote: request.slice(start, end), start, end };
}

export function verifyEvidence(request: string, quote: string): Evidence | null {
  if (!quote.trim()) return null;

  let found: Evidence | null = null;
  let start = request.indexOf(quote);
  while (start !== -1) {
    const end = start + quote.length;
    const startsInWord = wordCharacter.test(quote[0]) && wordCharacter.test(request[start - 1] ?? "");
    const endsInWord = wordCharacter.test(quote.at(-1) ?? "") && wordCharacter.test(request[end] ?? "");
    if (!startsInWord && !endsInWord) {
      if (found) return null;
      found = evidenceAt(request, start, end);
    }
    start = request.indexOf(quote, start + 1);
  }
  return found;
}

function getClause(request: string, evidence: Evidence): Evidence {
  let start = 0;
  let end = request.length;
  for (const match of request.matchAll(clauseBreak)) {
    if (match[1] && !exclusion.test(request.slice(start, match.index))) continue;
    const afterBreak = match.index + match[0].length;
    if (afterBreak <= evidence.start) start = afterBreak;
    if (match.index >= evidence.end) {
      end = match.index;
      break;
    }
  }

  const clause = request.slice(start, end);
  start += clause.length - clause.trimStart().length;
  end -= clause.length - clause.trimEnd().length;
  return evidenceAt(request, start, end);
}

function findGoverningHeading(request: string, clause: Evidence): Evidence | null {
  const lineStart = request.lastIndexOf("\n", clause.start - 1) + 1;
  if (lineStart === 0 || request.slice(lineStart, clause.start).trim()) return null;

  const precedingLines = [...request.slice(0, lineStart).matchAll(/[^\r\n]+/g)];
  for (const line of precedingLines.reverse()) {
    const text = line[0].trim().replace(listMarker, "");
    if (qualificationHeading.test(text)) {
      return evidenceAt(request, line.index, line.index + line[0].length);
    }
    if (text && !listMarker.test(line[0])) break;
  }
  return null;
}

export function inspectEvidence(request: string, evidence: Evidence): {
  evidence: Evidence;
  qualification: Qualification | null;
} {
  const clause = getClause(request, evidence);
  const before = request.slice(clause.start, evidence.start);
  const after = request.slice(evidence.end, clause.end);
  const itemAfter = after.split(newItem, 1)[0];
  const relatedAfter = itemAfter.split(unrelatedSuffix, 1)[0];
  const governingHeading = findGoverningHeading(request, clause);
  const context = governingHeading ? evidenceAt(request, governingHeading.start, clause.end) : clause;

  if (
    exclusion.test(evidence.quote) || exclusion.test(before) || exclusionAfter.test(relatedAfter) ||
    (governingHeading && exclusion.test(governingHeading.quote))
  ) {
    return { evidence: context, qualification: "excluded" };
  }
  if (conditional.test(before + evidence.quote + itemAfter) || governingHeading) {
    return { evidence: context, qualification: "conditional" };
  }
  return { evidence, qualification: null };
}
