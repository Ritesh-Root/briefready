"use client";

import { useEffect, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { colorVars, radiusVars, sizeVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Banner } from "@astryxdesign/core/Banner";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Icon } from "@astryxdesign/core/Icon";
import {
  Layout,
  LayoutHeader,
  LayoutContent,
  LayoutPanel,
  VStack,
  HStack,
  Section,
} from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { emptyDraft, readDraft, removeDraft, saveDraft, type Draft, type DraftInput } from "../lib/browser/draft";
import { maskContactDetails, restoreReviewEvidence } from "../lib/browser/privacy";
import { draftBrief, draftDeliverables } from "../lib/review/brief";
import { reviewInputSchema, reviewSchema, type Deliverable, type Evidence, type Finding, type Review } from "../lib/review/schema";
import { BriefEditor } from "./BriefEditor";
import { findingGroups, FindingsPanel } from "./FindingsPanel";
import { QuestionsEditor } from "./QuestionsEditor";
import { exampleRequest, projectTypeNames, RequestEditor } from "./RequestEditor";
import { SourcePanel } from "./SourcePanel";

const styles = stylex.create({
  brandMark: {
    color: colorVars["--color-on-accent"],
    backgroundColor: colorVars["--color-accent"],
    borderRadius: radiusVars["--radius-element"],
    width: sizeVars["--size-element-md"],
    height: sizeVars["--size-element-md"],
  },
  subtitle: {
    maxWidth: "37rem",
  },
  compact: {
    minWidth: 0,
  },
});

const tabs = [
  { value: "findings", label: "Findings" },
  { value: "brief", label: "Brief" },
  { value: "questions", label: "Questions" },
] as const;

type Session = NonNullable<Draft["session"]>;

function matchesInput(draft: DraftInput, reviewed: DraftInput) {
  return draft.request === reviewed.request
    && draft.projectType === reviewed.projectType
    && draft.maskContactDetails === reviewed.maskContactDetails;
}

function ReviewGuide() {
  return (
    <Card variant="muted" padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3}>What you’ll get</Heading>
          <Text as="p" color="secondary">A source-checked review, an editable brief, and questions to send to the client.</Text>
        </VStack>
        <Divider />
        {findingGroups.map(group => (
          <HStack gap={2} key={group.status} vAlign="start">
            <VStack paddingBlockStart={0.5}>
              <StatusDot variant={group.variant} label={group.label} />
            </VStack>
            <VStack gap={0.5}>
              <Text weight="semibold">{group.label}</Text>
              <Text color="secondary">{group.description}</Text>
            </VStack>
          </HStack>
        ))}
      </VStack>
    </Card>
  );
}

function ReviewSummary({ review }: { review: Review }) {
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold">{projectTypeNames[review.projectType]} project</Text>
        <Text type="supporting" color="secondary" aria-hidden="true">·</Text>
        <Text type="supporting" color="secondary">
          {review.mode === "gemini" ? "Gemini-assisted review" : "Rules-only review"}
        </Text>
      </HStack>
      <HStack gap={3} wrap="wrap" vAlign="center">
        {findingGroups.map(group => {
          const count = review.findings.filter(finding => finding.status === group.status).length;
          return (
            <HStack key={group.status} gap={1} vAlign="center">
              <Badge label={String(count)} variant={group.status === "confirmed" ? "green" : group.status === "unclear" ? "yellow" : "neutral"} />
              <Text type="supporting" weight="semibold">{group.label}</Text>
            </HStack>
          );
        })}
      </HStack>
    </VStack>
  );
}

export default function ReviewWorkspace() {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [isLoaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(true);
  const [isLoading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [replacePending, setReplacePending] = useState(false);
  const [sourceSelection, setSourceSelection] = useState<Evidence | null>(null);
  const [highlight, setHighlight] = useState<Evidence | null>(null);
  const [reviewKey, setReviewKey] = useState(0);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const focusNewResults = useRef(false);
  const pending = useRef<AbortController | null>(null);
  const isNarrow = useMediaQuery("(max-width: 820px)", true);
  const session = draft.session;
  const review = session?.review;
  const isStale = Boolean(session && !matchesInput(draft, session.input));

  useEffect(() => {
    const stored = readDraft();
    if (stored) setDraft(stored);
    setLoaded(true);
    return () => pending.current?.abort();
  }, []);

  useEffect(() => {
    if (!isLoaded || draft === emptyDraft) return;
    setSaved(saveDraft(draft));
  }, [draft, isLoaded]);

  useEffect(() => {
    if (!highlight) return;
    document.getElementById("active-source-quote")?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  useEffect(() => {
    if (!focusNewResults.current || !resultsRef.current) return;
    focusNewResults.current = false;
    resultsRef.current.focus({ preventScroll: true });
    if (isNarrow) resultsRef.current.scrollIntoView({ block: "start" });
  }, [reviewKey, isNarrow]);

  function updateInput(patch: Partial<DraftInput>) {
    setRequestError(null);
    setAnnouncement("");
    setReplacePending(false);
    setDraft(previous => ({ ...previous, ...patch }));
  }

  async function runReview(replace = false) {
    if (pending.current) return;

    const input = {
      request: draft.request,
      projectType: draft.projectType,
      maskContactDetails: draft.maskContactDetails,
    };
    const validation = reviewInputSchema.safeParse({
      request: input.request,
      projectType: input.projectType ?? undefined,
    });

    if (!validation.success) {
      setRequestError(input.request.trim() ? "Shorten the request to 5,000 characters or fewer." : "Enter a client request.");
      editorRef.current?.focus();
      return;
    }

    if (session?.hasManualEdits && !replace) {
      setReplacePending(true);
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setReplacePending(false);
    setLoading(true);
    setRequestError(null);
    setAnnouncement("Reviewing the request.");
    const masked = input.maskContactDetails
      ? maskContactDetails(input.request)
      : { text: input.request, replacements: [] };

    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: masked.text, projectType: validation.data.projectType }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("The review request failed.");

      const parsed = reviewSchema.safeParse(await response.json());
      if (!parsed.success) throw new Error("The review response was incomplete.");
      if (controller.signal.aborted) return;

      const review = restoreReviewEvidence(input.request, masked, parsed.data);
      setSourceSelection(null);
      setHighlight(null);
      focusNewResults.current = true;
      setReviewKey(key => key + 1);
      setDraft(previous => ({
        ...previous,
        session: { input, review, hasManualEdits: false, hasEditedBrief: false, editedDeliverableIds: [] },
        tab: "findings",
      }));
      setAnnouncement("Review ready.");
    } catch {
      if (!controller.signal.aborted) {
        setRequestError("The review couldn’t be completed. Try again.");
        setAnnouncement("");
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }

  function clearDraft() {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
    setRequestError(null);
    setSourceSelection(null);
    setHighlight(null);
    setReplacePending(false);
    focusNewResults.current = false;
    setDraft(emptyDraft);
    const removed = removeDraft();
    setSaved(removed);
    setAnnouncement(removed ? "Draft cleared." : "Draft cleared from this page. Browser storage is unavailable.");
    editorRef.current?.focus();
  }

  function editReview(update: (session: Session) => Session) {
    setDraft(previous => {
      if (!previous.session) return previous;
      return { ...previous, session: { ...update(previous.session), hasManualEdits: true } };
    });
  }

  function updateFinding(finding: Finding, remove = false) {
    editReview(current => {
      const { review } = current;
      const existing = review.findings.find(item => item.id === finding.id);
      const findings = remove
        ? review.findings.filter(item => item.id !== finding.id)
        : existing
          ? review.findings.map(item => item.id === finding.id ? finding : item)
          : [...review.findings, finding];
      const deliverableIds = new Set(review.deliverables.map(item => item.id));
      if (remove || finding.status !== "confirmed") {
        deliverableIds.delete(finding.id);
      } else if (existing?.status !== "confirmed") {
        deliverableIds.add(finding.id);
      }
      const generated = draftDeliverables(findings, deliverableIds).find(item => item.id === finding.id);
      let deliverables = review.deliverables;
      if (!current.editedDeliverableIds.includes(finding.id)) {
        const previousItem = review.deliverables.find(item => item.id === finding.id);
        if (generated && previousItem) {
          deliverables = deliverables.map(item => item.id === finding.id ? { ...generated, checked: item.checked } : item);
        } else if (generated) {
          deliverables = [...deliverables, generated];
        } else {
          deliverables = deliverables.filter(item => item.id !== finding.id);
        }
      }
      return {
        ...current,
        review: {
          ...review,
          findings,
          deliverables,
          brief: current.hasEditedBrief ? review.brief : draftBrief(findings, deliverableIds),
        },
      };
    });
    setHighlight(null);
    setAnnouncement(remove ? "Finding deleted." : "Finding saved.");
  }

  function updateDeliverable(item: Pick<Deliverable, "id"> & Partial<Deliverable>, remove = false) {
    editReview(current => {
      const { review } = current;
      const existing = review.deliverables.find(deliverable => deliverable.id === item.id);
      const deliverables = remove
        ? review.deliverables.filter(deliverable => deliverable.id !== item.id)
        : existing
          ? review.deliverables.map(deliverable => deliverable.id === item.id ? { ...deliverable, ...item } : deliverable)
          : [...review.deliverables, { id: item.id, text: item.text ?? "", checked: item.checked ?? false }];
      return {
        ...current,
        editedDeliverableIds: Array.from(new Set([...current.editedDeliverableIds, item.id])),
        review: { ...review, deliverables },
      };
    });
  }

  const sourceColumn = (
    <VStack gap={5}>
      {session && (
        <>
          <SourcePanel request={session.input.request} highlight={highlight} onSelect={setSourceSelection} />
          <Divider />
        </>
      )}
      <RequestEditor
        input={draft}
        isLoading={isLoading}
        isStale={isStale}
        editorRef={editorRef}
        error={requestError}
        onInputChange={updateInput}
        onExample={() => {
          updateInput({ request: exampleRequest, projectType: null });
          editorRef.current?.focus();
        }}
        onReview={() => void runReview()}
      />
      {replacePending && (
        <Banner status="warning" collapsible={false} title="Replace the current review?" description="A new review will replace the edited findings, brief, and questions.">
          <HStack gap={2} padding={3} wrap="wrap">
            <Button label="Replace review" variant="primary" onClick={() => void runReview(true)} />
            <Button label="Keep editing" onClick={() => setReplacePending(false)} />
          </HStack>
        </Banner>
      )}
    </VStack>
  );

  return (
    <Layout
      height="auto"
      contentWidth={1280}
      header={(
        <LayoutHeader padding={6} hasDivider role="banner">
          <VStack gap={5}>
            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
              <HStack gap={2} vAlign="center">
                <HStack hAlign="center" vAlign="center" xstyle={styles.brandMark}>
                  <Icon icon="checkDouble" size="sm" color="inherit" />
                </HStack>
                <Text size="lg" weight="bold">BriefReady</Text>
              </HStack>
              <HStack gap={2} wrap="wrap" vAlign="center">
                {(!isNarrow || !saved) && <Text type="supporting" color="secondary">{saved ? "Drafts stay in this browser" : "Draft storage is unavailable"}</Text>}
                <Button label="Clear draft" size="sm" variant="ghost" onClick={clearDraft} />
              </HStack>
            </HStack>
            <VStack gap={1}>
              <Heading level={1} type="display-3" textWrap="balance">Turn a client request into a clear brief.</Heading>
              <Text as="p" size="lg" color="secondary" xstyle={styles.subtitle}>
                Check what the client said, identify open decisions, and share a brief and follow-up questions.
              </Text>
              <output aria-live="polite">
                {announcement && <Text type="supporting" color="secondary">{announcement}</Text>}
              </output>
            </VStack>
          </VStack>
        </LayoutHeader>
      )}
      start={!isNarrow ? (
        <LayoutPanel width="min(42%, 32rem)" padding={6} hasDivider isScrollable={false} label="Client request and evidence" role="complementary">
          {sourceColumn}
        </LayoutPanel>
      ) : undefined}
      content={(
        <LayoutContent padding={6} isScrollable={false} role="main">
          <VStack gap={6} xstyle={styles.compact}>
            {isNarrow && (
              <>
                <Section padding={6}>{sourceColumn}</Section>
                <Divider />
              </>
            )}
            <Section padding={6}>
              <VStack gap={4} xstyle={styles.compact}>
                <Heading level={2}>Review</Heading>
                {isLoading && <Banner status="info" title="Reviewing the request…" />}
                {!review && !isLoading && <ReviewGuide />}
                {session && review && (
                  <section ref={resultsRef} key={reviewKey} tabIndex={-1} hidden={isLoading} aria-label="Review results">
                    <VStack gap={4}>
                      <ReviewSummary review={review} />
                      <TabList
                        role="tablist"
                        value={draft.tab}
                        onChange={value => {
                          const tab = tabs.find(item => item.value === value);
                          if (tab) setDraft(previous => ({ ...previous, tab: tab.value }));
                        }}
                        hasDivider
                      >
                        {tabs.map(tab => <Tab key={tab.value} value={tab.value} label={tab.label} panelId={`review-${tab.value}`} />)}
                      </TabList>
                      <section id="review-findings" role="tabpanel" aria-label="Findings" hidden={draft.tab !== "findings"}>
                        <FindingsPanel
                          findings={review.findings}
                          request={session.input.request}
                          sourceSelection={sourceSelection}
                          onShow={evidence => setHighlight({ ...evidence })}
                          onSave={updateFinding}
                          onDelete={finding => updateFinding(finding, true)}
                        />
                      </section>
                      <section id="review-brief" role="tabpanel" aria-label="Brief" hidden={draft.tab !== "brief"}>
                        <BriefEditor
                          review={review}
                          onBriefChange={brief => editReview(current => ({
                            ...current,
                            hasEditedBrief: true,
                            review: { ...current.review, brief },
                          }))}
                          onDeliverableChange={updateDeliverable}
                          onDeliverableRemove={id => updateDeliverable({ id }, true)}
                        />
                      </section>
                      <section id="review-questions" role="tabpanel" aria-label="Questions" hidden={draft.tab !== "questions"}>
                        <QuestionsEditor
                          review={review}
                          onChange={questions => editReview(current => ({ ...current, review: { ...current.review, questions } }))}
                        />
                      </section>
                    </VStack>
                  </section>
                )}
              </VStack>
            </Section>
          </VStack>
        </LayoutContent>
      )}
    />
  );
}
