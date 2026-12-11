import type { Deliverable, Finding, Review } from "./schema";

type ExportFormat = "text" | "markdown";

export function draftDeliverables(findings: Finding[], deliverableIds: ReadonlySet<string>): Deliverable[] {
  const quotes = new Set<string>();
  const deliverables: Deliverable[] = [];

  for (const finding of findings) {
    if (finding.status !== "confirmed" || !finding.evidence || !deliverableIds.has(finding.id)) continue;
    const { quote } = finding.evidence;
    const normalized = quote.trim().toLowerCase();
    if (quotes.has(normalized)) continue;

    quotes.add(normalized);
    deliverables.push({ id: finding.id, text: quote, checked: false });
  }

  return deliverables;
}

export function draftBrief(findings: Finding[], deliverableIds: ReadonlySet<string>): string {
  const deliverables = draftDeliverables(findings, deliverableIds);
  const requirements = findings.filter(
    finding => finding.status === "confirmed" && finding.evidence && !deliverableIds.has(finding.id),
  );
  const open = [...new Set(
    findings.filter(finding => finding.status !== "confirmed")
      .map(finding => finding.evidence ? `${finding.title} (${finding.evidence.quote.replace(/\s+/g, " ")})` : finding.title),
  )];

  const sections = [
    deliverables.length
      ? ["Confirmed scope", ...deliverables.map(item => `- ${item.text}`)].join("\n")
      : "Confirm the deliverables before estimating the work.",
  ];
  if (requirements.length) {
    sections.push(["Confirmed details", ...requirements.map(item => `- ${item.evidence?.quote}`)].join("\n"));
  }
  if (open.length) {
    sections.push(["Clarifications and scope notes", ...open.map(title => `- ${title}`)].join("\n"));
  }

  return sections.join("\n\n");
}

function inlineText(value: string, format: ExportFormat): string {
  return exportText(value.trim().replace(/\s*\r?\n\s*/g, " "), format);
}

function exportText(value: string, format: ExportFormat): string {
  return format === "markdown"
    ? value.replace(/[\\`*_{}\[\]<>~|]/g, "\\$&")
    : value;
}

export function exportBrief(review: Review, format: ExportFormat): string {
  const title = format === "markdown" ? "# Project brief" : "Project brief";
  const checklistHeading = format === "markdown" ? "## Deliverables" : "Deliverables";
  const checklist = review.deliverables.map(item =>
    `- [${item.checked ? "x" : " "}] ${inlineText(item.text, format)}`,
  );
  const sections = [title, exportText(review.brief.trim(), format)];
  if (checklist.length) sections.push([checklistHeading, ...checklist].join("\n"));

  return sections.filter(Boolean).join("\n\n");
}

export function exportQuestions(review: Review, format: ExportFormat): string {
  const heading = format === "markdown" ? "# Follow-up questions" : "Follow-up questions";
  const questions = review.questions.map((question, index) => {
    const text = `${index + 1}. ${inlineText(question.text, format)}`;
    const reason = inlineText(question.reason, format);
    return reason ? `${text}\n   ${reason}` : text;
  });

  return [heading, ...questions].join("\n\n");
}
