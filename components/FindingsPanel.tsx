"use client";

import { Fragment, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { borderVars, colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading, Text } from "@astryxdesign/core/Text";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Icon } from "@astryxdesign/core/Icon";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { inspectEvidence } from "../lib/review/evidence";
import type { Evidence, Finding } from "../lib/review/schema";

const styles = stylex.create({
  content: {
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
  quote: {
    margin: 0,
    paddingInlineStart: spacingVars["--spacing-2"],
    borderInlineStartColor: colorVars["--color-accent"],
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: borderVars["--border-width"],
  },
});

export const findingGroups = [
  { status: "confirmed", label: "Confirmed", variant: "success", description: "Scope stated in the client’s own words." },
  { status: "unclear", label: "Unclear", variant: "warning", description: "Wording that needs a more specific answer." },
  { status: "missing", label: "Missing", variant: "neutral", description: "Decisions the client hasn’t made in the request." },
] as const;

type FindingEditorProps = {
  finding: Finding | null;
  request: string;
  sourceSelection: Evidence | null;
  onSave: (finding: Finding) => void;
  onCancel: () => void;
};

function FindingEditor({ finding, request, sourceSelection, onSave, onCancel }: FindingEditorProps) {
  const [title, setTitle] = useState(finding?.title ?? "");
  const [reason, setReason] = useState(finding?.reason ?? "");
  const [status, setStatus] = useState<Finding["status"]>(finding?.status ?? "unclear");
  const [evidence, setEvidence] = useState<Evidence | null>(finding?.evidence ?? null);
  const [hasSource, setHasSource] = useState(finding?.status === "confirmed");
  const [error, setError] = useState<string | null>(null);
  const selectorRef = useRef<HTMLTextAreaElement>(null);
  const inspected = evidence ? inspectEvidence(request, evidence) : null;
  const qualificationNote = inspected?.qualification === "excluded"
    ? "The client excludes this item. Keep it Unclear to record the exclusion."
    : inspected?.qualification === "conditional"
      ? "This item depends on a condition. Keep it Unclear until the client confirms it."
      : null;

  function useSource(selection: Evidence) {
    setEvidence(selection);
    setHasSource(true);
    setError(null);
  }

  function captureSelection() {
    const textarea = selectorRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const quote = request.slice(start, end);
    if (quote.trim()) {
      useSource({ quote, start, end });
    } else {
      setError("Select the words you want to cite, then choose Use selected text.");
      textarea.focus();
    }
  }

  function save() {
    if (!title.trim() || !reason.trim()) {
      setError("Enter a title and explain why the finding matters.");
      return;
    }
    if (status === "confirmed" && (!hasSource || !evidence)) {
      setError("Select and use wording from the original request to confirm this finding.");
      return;
    }
    if (status === "confirmed" && qualificationNote) {
      setError("Choose Unclear to save this finding with its source context.");
      return;
    }
    if (status === "unclear" && !evidence) {
      setError("Select the wording that needs clarification, or mark this finding as Missing.");
      return;
    }

    onSave({
      id: finding?.id ?? crypto.randomUUID(),
      title: title.trim(),
      reason: reason.trim(),
      status,
      evidence: status === "missing" ? null : inspected?.evidence ?? null,
    });
  }

  return (
    <form onSubmit={event => { event.preventDefault(); save(); }}>
      <VStack gap={3} paddingBlock={3}>
        <Heading level={3}>{finding ? "Edit finding" : "New finding"}</Heading>
        <TextInput label="Finding title" value={title} onChange={setTitle} hasAutoFocus />
        <RadioList
          label="Finding status"
          orientation="horizontal"
          value={status}
          onChange={value => {
            const group = findingGroups.find(group => group.status === value);
            if (group) setStatus(group.status);
            setError(null);
          }}
        >
          {findingGroups.map(group => (
            <RadioListItem key={group.status} label={group.label} value={group.status} />
          ))}
        </RadioList>
        <TextArea label="Why it matters" value={reason} onChange={setReason} rows={2} />
        {status !== "missing" && (
          <VStack gap={2}>
            {inspected && (
              <blockquote {...stylex.props(styles.quote, styles.content)}>
                <Text>“{inspected.evidence.quote}”</Text>
              </blockquote>
            )}
            {qualificationNote && <Banner status="warning" title={qualificationNote} />}
            {sourceSelection && (
              <HStack>
                <Button label="Use source selection" onClick={() => useSource(sourceSelection)} size="sm" />
              </HStack>
            )}
            <details open={!evidence || (status === "confirmed" && !hasSource) ? true : undefined}>
              <summary>Choose a source quote</summary>
              <VStack gap={2} paddingBlockStart={2}>
                <TextArea
                  ref={selectorRef}
                  label="Select source text"
                  description="Select the exact words and choose Use selected text."
                  value={request}
                  isReadOnly
                  rows={3}
                />
                <HStack>
                  <Button label="Use selected text" size="sm" onClick={captureSelection} />
                </HStack>
              </VStack>
            </details>
          </VStack>
        )}
        {error && <Banner status="error" role="alert" title={error} />}
        <HStack gap={2}>
          <Button label="Save finding" variant="primary" type="submit" />
          <Button label="Cancel" variant="ghost" onClick={onCancel} />
        </HStack>
      </VStack>
    </form>
  );
}

function FindingRow({
  finding,
  onShow,
  onEdit,
  onDelete,
}: {
  finding: Finding;
  onShow: (evidence: Evidence) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const evidence = finding.evidence;

  return (
    <VStack gap={2} as="article" paddingBlock={2}>
      <VStack gap={0.5}>
        <Heading level={4} xstyle={styles.content}>{finding.title}</Heading>
        <Text as="p" color="secondary" xstyle={styles.content}>{finding.reason}</Text>
      </VStack>
      {evidence && (
        <blockquote {...stylex.props(styles.quote, styles.content)}>
          <Text color="primary">“{evidence.quote}”</Text>
        </blockquote>
      )}
      <HStack gap={1} wrap="wrap" vAlign="center">
        {evidence && (
          <Button
            label={`Show source for ${finding.title}`}
            variant="secondary"
            size="sm"
            icon={<Icon icon="search" size="xsm" />}
            onClick={() => onShow(evidence)}
          >
            Show source
          </Button>
        )}
        <Button label={`Edit ${finding.title}`} variant="ghost" size="sm" onClick={onEdit}>Edit</Button>
        <Button label={`Delete ${finding.title}`} variant="ghost" size="sm" onClick={onDelete}>Delete</Button>
      </HStack>
    </VStack>
  );
}

export function FindingsPanel({
  findings,
  request,
  sourceSelection,
  onShow,
  onSave,
  onDelete,
}: {
  findings: Finding[];
  request: string;
  sourceSelection: Evidence | null;
  onShow: (evidence: Evidence) => void;
  onSave: (finding: Finding) => void;
  onDelete: (finding: Finding) => void;
}) {
  const [isAdding, setAdding] = useState(false);
  const [editingIds, setEditingIds] = useState<string[]>([]);
  const addButton = useRef<HTMLButtonElement>(null);

  function closeEditor(id?: string) {
    if (id) {
      setEditingIds(previous => previous.filter(editing => editing !== id));
    } else {
      setAdding(false);
    }
    addButton.current?.focus();
  }

  return (
    <VStack gap={4}>
      <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
        <Text as="p" color="secondary">Check findings against the original request.</Text>
        <Button ref={addButton} label="Add finding" size="sm" onClick={() => setAdding(true)} />
      </HStack>
      {isAdding && (
        <FindingEditor
          finding={null}
          request={request}
          sourceSelection={sourceSelection}
          onSave={finding => { onSave(finding); closeEditor(); }}
          onCancel={closeEditor}
        />
      )}
      {findingGroups.map(group => {
        const items = findings.filter(finding => finding.status === group.status);
        return (
          <VStack gap={1} key={group.status} as="section">
            <HStack gap={2} vAlign="center">
              <StatusDot variant={group.variant} label={group.label} />
              <Heading level={3}>{group.label}</Heading>
            </HStack>
            <Divider />
            {items.length === 0 && <Text as="p" color="secondary" type="supporting">No {group.label.toLowerCase()} findings.</Text>}
            {items.map((finding, index) => (
              <Fragment key={finding.id}>
                {index > 0 && <Divider />}
                {editingIds.includes(finding.id) ? (
                  <FindingEditor
                    finding={finding}
                    request={request}
                    sourceSelection={sourceSelection}
                    onSave={updated => { onSave(updated); closeEditor(finding.id); }}
                    onCancel={() => closeEditor(finding.id)}
                  />
                ) : (
                  <FindingRow
                    finding={finding}
                    onShow={onShow}
                    onEdit={() => setEditingIds(previous => [...previous, finding.id])}
                    onDelete={() => { onDelete(finding); addButton.current?.focus(); }}
                  />
                )}
              </Fragment>
            ))}
          </VStack>
        );
      })}
    </VStack>
  );
}
