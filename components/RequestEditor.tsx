"use client";

import { type RefObject } from "react";
import * as stylex from "@stylexjs/stylex";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading, Text } from "@astryxdesign/core/Text";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { projectTypes } from "../lib/review/schema";
import type { DraftInput } from "../lib/browser/draft";

export const exampleRequest = "Build a modern website quickly.";
export const requestLimit = 5000;

export const projectTypeNames = {
  website: "Website",
  app: "App",
  design: "Design",
  marketing: "Marketing",
  other: "Other",
};

const projectOptions = [
  { value: "auto", label: "Detect automatically" },
  ...projectTypes.map(value => ({ value, label: projectTypeNames[value] })),
];

const styles = stylex.create({
  editor: {
    backgroundColor: colorVars["--color-background-surface"],
  },
});

type RequestEditorProps = {
  input: DraftInput;
  isLoading: boolean;
  isStale: boolean;
  hasReview: boolean;
  editorRef: RefObject<HTMLTextAreaElement | null>;
  error: string | null;
  onInputChange: (patch: Partial<DraftInput>) => void;
  onExample: () => void;
  onReview: () => void;
};

export function RequestEditor({
  input,
  isLoading,
  isStale,
  hasReview,
  editorRef,
  error,
  onInputChange,
  onExample,
  onReview,
}: RequestEditorProps) {
  const tooLong = input.request.length > requestLimit;
  const message = tooLong ? "Shorten the request to 5,000 characters or fewer." : error;

  return (
    <form onSubmit={event => { event.preventDefault(); onReview(); }}>
      <VStack gap={4}>
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <Heading level={2} accessibilityLevel={2}>Client request</Heading>
          <Button label="Try example" size="sm" variant="secondary" onClick={onExample} isDisabled={isLoading} />
        </HStack>
        <VStack gap={1}>
          <TextArea
            ref={editorRef}
            label="Client request"
            isLabelHidden
            value={input.request}
            onChange={request => onInputChange({ request })}
            placeholder="Paste the client's email, message, or project notes here…"
            rows={7}
            isReadOnly={isLoading}
            status={message ? { type: "error", message } : undefined}
            statusVariant="detached"
            controlXstyle={styles.editor}
          />
          <HStack hAlign="end">
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {input.request.length.toLocaleString("en-US")} / 5,000
            </Text>
          </HStack>
        </VStack>
        <Selector
          label="Project type"
          options={projectOptions}
          value={input.projectType ?? "auto"}
          onChange={value => {
            const projectType = projectTypes.find(type => type === value) ?? null;
            onInputChange({ projectType });
          }}
          isDisabled={isLoading}
        />
        <CheckboxInput
          label="Mask contact details"
          description="Hide email addresses and phone numbers before sending the request for review."
          value={input.maskContactDetails}
          onChange={maskContactDetails => onInputChange({ maskContactDetails })}
          isDisabled={isLoading}
        />
        <VStack gap={2} hAlign="start">
          <Button
            label={isLoading ? "Reviewing request…" : "Review request"}
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isLoading}
            isDisabled={tooLong || (hasReview && !isStale)}
            endContent={<Icon icon="chevronRight" size="sm" />}
          />
          {isStale && !isLoading && (
            <Text type="supporting" color="secondary" as="p">Run a new review to apply these changes.</Text>
          )}
        </VStack>
      </VStack>
    </form>
  );
}
