# BriefReady

TryHackingMe by We Code Coders · Round 2, The Build · Team Chosen One

BriefReady turns a client message into an editable project brief and a ranked list of questions. A freelancer can check each finding against the original message before sharing either output.

## Try the build

- **Live app** — [briefready-beta-two.vercel.app](https://briefready-beta-two.vercel.app/)
- **Source** — [github.com/Ritesh-Root/briefready](https://github.com/Ritesh-Root/briefready)
- **Demo** — The companion video shows the review, source highlights, editing, copying and draft restoration.

## What the app does

- Paste up to 5,000 characters or load the built-in example. Choose a project type or let BriefReady detect one.
- Review Confirmed, Unclear and Missing findings next to the original request. Select a cited finding to highlight the exact words. Scope that is excluded or conditional stays outside the generated deliverables.
- Edit the findings, brief and deliverables, then edit and reorder the questions. Copy the brief and questions in plain text or Markdown.
- Mask email addresses and phone numbers before analysis while retaining the source in the browser. Drafts are saved in the browser and can be cleared from the workspace.

## See Quote or Question in action

> Build a modern website quickly

**Confirmed** — The client asks for a website.

**Unclear** — “modern” needs a visual reference, and “quickly” needs a date.

**First questions** — Which pages and features should the website include? What date should the project be ready?

## How it works

- **Workspace** — Next.js App Router, React, TypeScript and Astryx components with StyleX. The original request and review are side by side on desktop and stacked on mobile.
- **Review** — The Next.js API keeps Gemini credentials on the server. Zod checks the structured extraction. TypeScript verifies quotes and retains the client's wording in confirmed scope.
- **Rules and drafts** — JSON decision lists and vague-term rules add missing decisions and rank questions by impact. The labelled rules-only mode works without a provider key. Browser storage holds the current draft.

## Changes since Round 1

- Used the Astryx work-item template and StyleX for the workspace in place of the proposed Tailwind CSS and shadcn/ui stack.
- Built a single Gemini adapter with an explicit rules-only mode. The public app uses rules-only mode. Gemini success, malformed output and timeout are covered by simulated responses.
- Added regression cases for excluded and conditional scope. The review ranks questions for every applicable gap. Round 3 will measure accuracy on anonymized real requests.

## Round 3

1. **Incorporate client replies.** Paste the answers, update the brief with evidence from each reply, and show what changed and what remains open.
2. **Support Hinglish requests.** Recognize mixed Hindi and English wording, preserve exact source quotes, and let users choose the question language.
3. **Publish project-specific checklists and measure accuracy.** Tune decision checklists by project type and publish label and quote accuracy on at least 20 anonymized real requests.

## AI and template disclosure

Codex with GPT-6.2 Sol assisted implementation, testing and documentation. The workspace uses the Astryx work-item-detail template. BriefReady uses Gemini for structured extraction when configured, and deterministic checks control which source evidence reaches the generated brief.
