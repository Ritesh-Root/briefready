# BriefReady

Paste a client message, check each finding against its source, then edit the brief and copy a reply. With “Build a modern website quickly,” the review confirms the website, highlights “modern” and “quickly,” and asks about scope and delivery date.

[Open the live app](https://briefready-beta-two.vercel.app/)

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Try example** and **Review request** to start. Select **Show source** on a finding to inspect its wording. Use the **Brief** and **Questions** tabs to edit and copy either plain text or Markdown.

## Review pipeline

The Next.js App Router serves a React and TypeScript workspace built from the Astryx 0.7.17 work-item-detail template. StyleX compiles through Babel and PostCSS. The browser can mask recognizable email addresses and telephone numbers before sending a request. It retains a mapping back to the original selection.

`POST /api/review` accepts JSON with a `request` of 1–5,000 UTF-16 code units and an optional `projectType` of `website`, `app`, `design`, `marketing`, or `other`. The response contains the project type, review mode, findings, question order, editable brief, and deliverables. Evidence offsets use zero-based, half-open ranges in the submitted string.

Gemini can propose extractions. Zod validates the response, and the engine matches each quote to the submitted text. Deterministic checks preserve conditions and exclusions. Decision checklists generate questions about gaps. The initial brief and checklist use source wording. The user controls subsequent edits.

The default installation runs in **Rules-only review** mode. To enable Gemini, copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` on the server. The optional settings are `GEMINI_MODEL` (default `gemini-3.1-flash-lite`) and `GEMINI_TIMEOUT_MS` (default `6000` per attempt, maximum `15000`). After a failed attempt, the adapter retries once and then returns the rules-only review. In that mode, uncommon vocabulary may need manual review.

The app stores the original request and edited review in local browser storage. **Clear draft** removes them from that browser. The review route uses no database. Its application logs omit the request, and its responses disable caching.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the production server and exercises the workspace on desktop and mobile. Set `BRIEFREADY_E2E_URL` to exercise an existing deployment. With Chromium and FFmpeg installed, run `BRIEFREADY_RECORD_DEMO=1 npm run test:e2e -- --project=demo` to record the example from the production build.

The test inputs are constructed fixtures. The Gemini integration tests use controlled provider responses, including timeouts and malformed output.

## AI and template disclosure

Codex and three GPT-6.2 Sol agents assisted implementation and verification. The Astryx template supplied the responsive frame. Its component styling, Gemini's optional role, and the rules that verify source evidence are described above.
