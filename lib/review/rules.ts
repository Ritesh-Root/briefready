import decisions from "../../data/decisions.json";
import vagueTerms from "../../data/vague-terms.json";
import { evidenceAt, inspectEvidence } from "./evidence";
import type { Qualification } from "./evidence";
import type { Evidence, Finding, ProjectType, Question } from "./schema";

interface Rule {
  id: string;
  title: string;
  pattern: RegExp;
}

export interface RankedQuestion extends Question {
  priority: number;
}

interface Decision {
  id: string;
  title: string;
  reason: string;
  question: string;
  priority: number;
}

const projectRules: Record<ProjectType, Rule> = {
  website: { id: "website", title: "Website", pattern: /\b(?:web\s?sites?|sites?(?!\s+(?:visits?|surveys?|inspections?|offices?))|landing pages?|online stores?|e[- ]?commerce sites?)\b/i },
  app: { id: "app", title: "App", pattern: /\b(?:(?:mobile |web |desktop |native )?(?:apps?|applications?)|software)\b/i },
  design: { id: "design", title: "Design", pattern: /\b(?:logos?|brand identit(?:y|ies)|brand guidelines|branding|graphic design|graphic assets?|illustrations?|posters?|brochures?|flyers?|(?:poster|packaging|brochure|print|product|UI|UX) design)\b/i },
  marketing: { id: "marketing", title: "Marketing", pattern: /\b(?:(?:email|social media|marketing|ad|outreach) campaigns?|campaigns?|(?:digital |email |social media )?marketing|(?:Instagram|Facebook|LinkedIn|TikTok) (?:posts?|carousels?|reels?|ads?))\b/i },
  other: { id: "project", title: "Project", pattern: /\b(?:spreadsheets?|dashboards?|reports?|training (?:guides?|manuals?|materials)|data migration|automation|translations?|videos?|presentations?|documents?)\b/i },
};

const pageCount = /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?|single[- ]page)\b/i;
const pages = /\b(?:home|about(?: us)?|services?|menu|pricing|gallery|portfolio|contact(?: us)?|blog|faqs?|shop|products?|testimonials|careers|privacy(?: policy)?)\s+pages?\b/i;
const namedPages = /\b(?:home|about(?: us)?|services?|menu|pricing|gallery|portfolio|contact(?: us)?|blog|faqs?|shop|products?|testimonials|careers)(?:(?:,\s*(?:and\s+)?|\s+(?:and|&)\s+)(?:home|about(?: us)?|services?|menu|pricing|gallery|portfolio|contact(?: us)?|blog|faqs?|shop|products?|testimonials|careers))+\s+pages?\b/i;

const featureRules: Rule[] = [
  { id: "pages", title: "Pages", pattern: new RegExp(`${namedPages.source}|${pageCount.source}|${pages.source}`, "i") },
  { id: "contact-form", title: "Contact form", pattern: /\b(?:(?:contact|enquiry|inquiry|lead capture|intake|sign[- ]?up|registration|feedback|quote request) forms?)\b/i },
  { id: "booking", title: "Booking", pattern: /\b(?:(?:appointment|online|event|table) bookings?|reservations?|scheduling (?:system|tool)|book (?:appointments?|sessions?|tables?))\b/i },
  { id: "payments", title: "Payments", pattern: /\b(?:(?:donat(?:e|ions?) via (?:Stripe|PayPal))|payment (?:processing|gateways?)|(?:(?:online|card|in[- ]app) )?payments?(?!\s+(?:terms?|schedules?|deadlines?|milestones?))|billing (?:system|integration)|checkout|Stripe|PayPal)\b/i },
  { id: "auth", title: "Accounts and sign-in", pattern: /\b(?:(?:(?:user|customer|member) (?:accounts?|profiles?)|account creation|accounts?(?!\s+(?:manager|representative|owner|details)))|log[- ]?in|sign[- ]?in|single sign[- ]on|user authentication)\b/i },
  { id: "search", title: "Search", pattern: /\b(?:(?:site|product|full[- ]text) search|search bar|search functionality|search and filters?)\b/i },
  { id: "catalog", title: "Product catalog", pattern: /\b(?:product (?:catalog(?:ue)?|listings?)|(?:online )?shop(?:ping)? cart|inventory tracking)\b/i },
  { id: "newsletter", title: "Newsletter", pattern: /\b(?:newsletter(?: sign[- ]?up)?|mailing list(?: sign[- ]?up)?)\b/i },
  { id: "blog", title: "Blog", pattern: /\b(?:blog section|blog)(?!\s+(?:page|posts?))\b/i },
  { id: "notifications", title: "Notifications", pattern: /\b(?:(?:(?:push|email) )?notifications?|text reminders?|in[- ]app alerts?)\b/i },
  { id: "app-flows", title: "App flows", pattern: /\b(?:task (?:tracking|management)|attendance tracking|progress tracking|offline access|onboarding(?: flow)?|real[- ]time chat|direct messaging)\b/i },
  { id: "data-views", title: "Data views", pattern: /\b(?:(?:admin|analytics|reporting|inventory|sales) dashboards?|analytics reports?|CSV exports?|audit logs?|data visuali[sz]ation)\b/i },
  { id: "logo", title: "Logo", pattern: /\blogos?\b/i },
  { id: "brand-guidelines", title: "Brand guidelines", pattern: /\b(?:brand guidelines|brand books?|style guides?)\b/i },
  { id: "brand-assets", title: "Brand assets", pattern: /\b(?:business cards?|letterheads?|social media templates?|illustrations?|posters?|brochures?|flyers?|icons?|packaging mockups?)\b/i },
  { id: "campaign-assets", title: "Campaign assets", pattern: /\b(?:\d+\s+(?:Instagram |Facebook |LinkedIn |social media )?(?:posts?|ads?|emails?|videos?|reels?)|ad creatives?|email sequences?|blog posts?|explainer videos?)\b/i },
];

const date = /(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|tomorrow|(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)|(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?)|(?:\d{4}-\d{2}-\d{2})|(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)|(?:\d+\s+(?:business )?(?:days?|weeks?|months?)))/i;
const decisionPatterns: Record<string, RegExp> = {
  deadline: new RegExp(`\\b(?:by|before|on|within|in|due(?: on)?|deadline(?: is|:)?|launch(?: date)?(?: is|:)?)\\s+(?:next\\s+|this\\s+)?${date.source}\\b`, "i"),
  audience: /\b(?:(?:primary |target )?(?:audience|users?|customers?)\s*(?:is|are|will be|:|include)\s+[^.?!;\n,]{3,100}|(?:aimed at|targeted? at|targeting|for)\s+(?:(?:local|remote|new|existing|prospective|small|large|independent|high school)\s+)?(?:users|customers|students|teachers|parents|employees|businesses|shoppers|members|visitors|patients|clients|staff|owners|developers|donors|volunteers|graduates|designers)\b)/i,
  budget: /(?:(?:\b(?:budget(?:ed)?(?: (?:is|of))?|up to|maximum(?: of)?)\s*[:=]?\s*)(?:(?:USD|INR|EUR|GBP|CAD|AUD)\s*)?(?:US\$|[$€£₹])?\s*\d(?:[\d,]*\d)?(?:\.\d{1,2})?(?:\s*[km]\b)?|(?:US\$|[$€£₹])\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[km]\b)?|\b\d[\d,.]*\s*(?:USD|INR|EUR|GBP|CAD|AUD|rupees|dollars|euros|pounds)\b)(?:\s*(?:to|[–—-])\s*(?:US\$|[$€£₹])?\s*\d(?:[\d,]*\d)?(?:\.\d{1,2})?(?:\s*[km]\b)?)?/i,
  approval: /\b(?:[^.,;!?\n]{1,65}\s+(?:will approve|will sign off|has final approval|gives final approval)|(?:final approval|approval owner|point of contact)\s*(?:is|:|will be)\s*[^.,;!?\n]{2,65})\b/i,
  direction: /\b(?:(?:follow|use|match|refer to|stick to|replicate)\s+(?:(?:our|the|existing|current|provided|supplied|client['’]s)\s+)*(?:brand (?:guidelines|colou?rs|palettes?|identity)|style guide|colou?r palette|design reference)|(?:follow|use|match|reference|inspired by|similar to)\s+(?:https?:\/\/|www\.)\S+|(?:we(?:['’]ll| will)\s+(?:send|provide|supply)\s+[^.?!;\n]{0,65}\b(?:colou?r palette|style guide|brand guidelines))|(?:colou?rs?|palette)\s*(?:are|is|:|should be)\s+[^.?!;\n]{3,65})/i,
  content: /\b(?:(?:we|I|you|the client|our team|our staff)\s*(?:['’]ll| will| can| shall)?\s+(?:provide|supply|send|write|deliver|upload)\s+[^.?!;\n]{0,80}\b(?:copy|images|photos|photography|content|text)|(?:copy|images|photos|content)\s+(?:will be |is |are )?(?:provided|supplied|written) by\s+[^.?!;\n]{2,55})/i,
  hosting: /\b(?:(?:we|I|you|the client|our team)\s*(?:['’]ll| will)\s+(?:host(?: (?:it|the (?:site|website)))?(?: (?:on|with|at))?\s+[^.?!;\n]{2,65}|(?:manage|handle|provide|supply)\s+[^.?!;\n]{0,40}\b(?:hosting|domain access))|host(?:ed)?\s+(?:on|with)\s+[^.?!;\n]{2,65}|hosting (?:by|on|with)\s+[^.?!;\n]{2,65})/i,
  platform: /\b(?:iOS|Android|Windows|macOS|Linux|web browsers?|Chrome|Safari|web app)(?:\s*(?:,|and|or|&|\/)\s*(?:iOS|Android|Windows|macOS|Linux|web browsers?|Chrome|Safari))*\b/i,
  files: /\b(?:SVG|PNG|JPE?G|EPS|PSD|PDF|AI files?|Figma (?:files?|source)|(?:editable|layered|open) source files?|source files?)(?:\s*(?:,|and|or|&|\/)\s*(?:SVG|PNG|JPE?G|EPS|PSD|PDF|AI files?))*\b/i,
  channel: /\b(?:Instagram|Facebook|LinkedIn|TikTok|YouTube|Google Ads|Meta Ads|email newsletter|direct mail|organic search|paid search)\b/i,
  success: /\b(?:(?:target|goal|success|KPI)\s*(?:is|:|of|should be)\s*[^.?!;\n]{3,90}|(?:reach|generate|achieve|increase by)\s+(?:at least\s+)?\d[\d,]*(?:\s*%|\s+[^.?!;\n]{2,55}))/i,
};

const intent = /\b(?:need|want|require|build|create|develop|make|design|produce|launch|deliver|commission|scope|add|include|set up|redesign|update)\b/i;
const existingOrSupplied = /\b(?:(?:already|currently) (?:have|has|use|uses|using)|(?:your|our|the|an?) (?:existing|current|old|previous)|(?:follow|use|match|reference)|(?:we|i|you|the client|our team)(?:['’]ll| will| can| shall) (?:send|supply|provide))\s+(?:[\w-]+\s+){0,2}$/i;

function matches(request: string, pattern: RegExp): Evidence[] {
  return Array.from(request.matchAll(new RegExp(pattern.source, `${pattern.flags}g`)),
    match => evidenceAt(request, match.index, match.index + match[0].length));
}

function previousWords(request: string, evidence: Evidence): string {
  return request.slice(0, evidence.start).split(/[.!?;\r\n]/).at(-1) ?? "";
}

export function detectProjectType(request: string): ProjectType | undefined {
  const candidates = Object.entries(projectRules)
    .flatMap(([projectType, rule]) => matches(request, rule.pattern).map(evidence => ({
      evidence,
      projectType: projectType as ProjectType,
      prefix: previousWords(request, evidence),
    })))
    .filter(({ evidence }) => !inspectEvidence(request, evidence).qualification)
    .sort((left, right) => left.evidence.start - right.evidence.start);

  const direct = candidates.find(({ prefix }) => intent.test(prefix) && !existingOrSupplied.test(prefix));
  return direct?.projectType ?? candidates[0]?.projectType;
}

export function qualificationFinding(id: string, title: string, evidence: Evidence, qualification: Qualification): Finding {
  return {
    id,
    title: qualification === "excluded" ? `${title} excluded` : `${title} conditional`,
    status: "unclear",
    evidence,
    reason: qualification === "excluded"
      ? "The client excludes this item in the quoted wording."
      : "The client makes this item optional or dependent on the quoted condition.",
  };
}

function decisionRules(projectType: ProjectType): Decision[] {
  return [...decisions[projectType], ...decisions.shared];
}

function toQuestion(decision: Decision): RankedQuestion {
  return { id: decision.id, text: decision.question, reason: decision.reason, priority: decision.priority };
}

function qualifierQuestion(id: string, title: string): RankedQuestion {
  return {
    id,
    text: `What needs to happen before we include ${title.toLowerCase()} in scope?`,
    reason: "Makes it clear when the optional work should be estimated or scheduled.",
    priority: 27,
  };
}

function featureMatches(request: string, rule: Rule): ReturnType<typeof inspectEvidence>[] {
  return matches(request, rule.pattern)
    .filter(evidence => !existingOrSupplied.test(previousWords(request, evidence)))
    .map(evidence => inspectEvidence(request, evidence));
}

function scopeEvidence(projectType: ProjectType, confirmedFeatures: Finding[]): Evidence | undefined {
  const detailIds: Record<ProjectType, string[]> = {
    website: ["pages"],
    app: ["auth", "app-flows", "notifications", "booking", "payments", "data-views", "search"],
    design: ["logo", "brand-guidelines", "brand-assets"],
    marketing: ["campaign-assets"],
    other: ["data-views"],
  };
  const details = confirmedFeatures.filter(finding => detailIds[projectType].some(id => finding.id === id || finding.id.startsWith(`${id}-`)));
  if (!details.length) return undefined;
  if (projectType === "website" && details.length === 1) {
    const quote = details[0].evidence?.quote ?? "";
    if (!pageCount.test(quote) && !namedPages.test(quote)) return undefined;
  }
  if (["app", "design", "other"].includes(projectType) && details.length < 2) return undefined;
  return details[0].evidence ?? undefined;
}

export function applyRules(request: string, projectType: ProjectType) {
  const findings: Finding[] = [];
  const questions = new Map<string, RankedQuestion>();
  const deliverableIds = new Set<string>();
  const qualifiedPatterns: RegExp[] = [];
  const rules = [projectRules[projectType], ...featureRules];
  const sameEvidence = (evidence: Evidence) => findings.some(finding =>
    finding.evidence?.start === evidence.start && finding.evidence.end === evidence.end,
  );

  for (const rule of rules) {
    const matches = featureMatches(request, rule);
    const qualified = matches.find(candidate => candidate.qualification === "excluded")
      ?? matches.find(candidate => candidate.qualification === "conditional");
    if (qualified?.qualification) {
      qualifiedPatterns.push(rule.pattern);
      if (!sameEvidence(qualified.evidence)) {
        findings.push(qualificationFinding(rule.id, rule.title, qualified.evidence, qualified.qualification));
        if (qualified.qualification === "conditional") questions.set(rule.id, qualifierQuestion(rule.id, rule.title));
      }
      continue;
    }

    const uniqueQuotes = new Set<string>();
    for (const { evidence } of matches) {
      if (sameEvidence(evidence) || uniqueQuotes.has(evidence.quote.toLowerCase())) continue;
      uniqueQuotes.add(evidence.quote.toLowerCase());

      const id = uniqueQuotes.size === 1 ? rule.id : `${rule.id}-${uniqueQuotes.size}`;
      const title = rule.id === "pages" ? evidence.quote : rule.title;
      findings.push({
        id,
        title,
        status: "confirmed",
        evidence,
        reason: "The client names this item in the request.",
      });
      deliverableIds.add(id);
    }
  }

  const resolvedDecisions = new Set<string>();
  for (const decision of decisionRules(projectType)) {
    const evidence = decision.id === "scope"
      ? scopeEvidence(projectType, findings.filter(finding => finding.status === "confirmed"))
      : matches(request, decisionPatterns[decision.id])
        .find(evidence => !inspectEvidence(request, evidence).qualification);
    if (evidence) {
      resolvedDecisions.add(decision.id);
      if (!sameEvidence(evidence)) {
        findings.push({
          id: decision.id,
          title: decision.title,
          status: "confirmed",
          evidence,
          reason: `The client provides a specific detail about ${decision.title.toLowerCase()}.`,
        });
      }
      continue;
    }

    findings.push({ id: decision.id, title: decision.title, status: "missing", reason: decision.reason, evidence: null });
    questions.set(decision.id, toQuestion(decision));
  }

  for (const term of vagueTerms) {
    const match = matches(request, new RegExp(`\\b(?:${term.pattern})\\b`, "i"))
      .find(evidence => !inspectEvidence(request, evidence).qualification);
    if (!match || resolvedDecisions.has(term.decision)) continue;

    findings.push({
      id: `vague-${term.id}`,
      title: match.quote[0].toUpperCase() + match.quote.slice(1),
      status: "unclear",
      evidence: match,
      reason: term.reason,
    });
    if (!questions.has(term.decision)) {
      questions.set(term.decision, { id: term.decision, text: term.question, reason: term.reason, priority: term.priority });
    }
  }

  return { findings, deliverableIds, questions, qualifiedPatterns };
}
