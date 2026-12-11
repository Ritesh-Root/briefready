"use client";

import { useRef } from "react";
import * as stylex from "@stylexjs/stylex";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/Layout";
import type { Evidence } from "../lib/review/schema";

const styles = stylex.create({
  source: {
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    userSelect: "text",
  },
  scroller: {
    maxHeight: "17rem",
    scrollPaddingBlock: spacingVars["--spacing-3"],
  },
  highlight: {
    backgroundColor: colorVars["--color-warning-muted"],
    color: colorVars["--color-on-warning-muted"],
    borderRadius: radiusVars["--radius-inner"],
    scrollMarginBlock: spacingVars["--spacing-3"],
  },
});

export function SourcePanel({
  request,
  highlight,
  onSelect,
}: {
  request: string;
  highlight: Evidence | null;
  onSelect: (evidence: Evidence) => void;
}) {
  const sourceRef = useRef<HTMLParagraphElement>(null);

  function captureSelection() {
    const source = sourceRef.current;
    const selection = window.getSelection();
    if (!source || !selection?.rangeCount || selection.isCollapsed) return;

    const range = selection.getRangeAt(0);
    if (!source.contains(range.startContainer) || !source.contains(range.endContainer)) return;

    const before = range.cloneRange();
    before.selectNodeContents(source);
    before.setEnd(range.startContainer, range.startOffset);

    const start = before.toString().length;
    const end = start + range.toString().length;
    const quote = request.slice(start, end);
    if (quote.trim()) onSelect({ quote, start, end });
  }

  return (
    <VStack gap={3} as="section">
      <Heading level={2}>Original request</Heading>
      <Card variant="muted" padding={3}>
        <VStack isScrollable xstyle={styles.scroller}>
          <p
            ref={sourceRef}
            id="review-source"
            {...stylex.props(styles.source)}
            onPointerUp={captureSelection}
            onKeyUp={captureSelection}
          >
            {highlight ? (
              <>
                {request.slice(0, highlight.start)}
                <mark id="active-source-quote" aria-current="true" {...stylex.props(styles.highlight)}>
                  {request.slice(highlight.start, highlight.end)}
                </mark>
                {request.slice(highlight.end)}
              </>
            ) : request}
          </p>
        </VStack>
      </Card>
      <Text type="supporting" color="secondary" as="p">
        Show a finding’s source to highlight it here. You can also select text to cite in a finding.
      </Text>
    </VStack>
  );
}
