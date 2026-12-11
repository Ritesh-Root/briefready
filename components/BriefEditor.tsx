"use client";

import { Fragment } from "react";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { exportBrief } from "../lib/review/brief";
import type { Deliverable, Review } from "../lib/review/schema";
import { ExportControls } from "./ExportControls";

export function BriefEditor({
  review,
  onBriefChange,
  onDeliverableChange,
  onDeliverableRemove,
}: {
  review: Review;
  onBriefChange: (brief: string) => void;
  onDeliverableChange: (deliverable: Deliverable) => void;
  onDeliverableRemove: (id: string) => void;
}) {
  return (
    <VStack gap={4}>
      <Text color="secondary" as="p">Edit the draft and checklist before sharing the scope.</Text>
      <ExportControls
        label="brief"
        canCopy={Boolean(review.brief.trim()) || review.deliverables.some(item => Boolean(item.text.trim()))}
        serialize={format => exportBrief(review, format)}
      />
      <TextArea label="Brief draft" value={review.brief} onChange={onBriefChange} rows={6} />
      <VStack gap={2} as="section">
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <Heading level={3}>Deliverables</Heading>
          <Button
            label="Add deliverable"
            size="sm"
            onClick={() => onDeliverableChange({ id: crypto.randomUUID(), text: "", checked: false })}
          />
        </HStack>
        <Divider />
        {review.deliverables.length === 0 && (
          <Text color="secondary" as="p">No deliverables yet.</Text>
        )}
        {review.deliverables.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 && <Divider />}
            <VStack gap={1} paddingBlock={1}>
              <TextInput
                label={`Deliverable ${index + 1}`}
                value={item.text}
                placeholder="Describe the deliverable"
                onChange={text => onDeliverableChange({ ...item, text })}
                hasAutoFocus={item.text === ""}
              />
              <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                <CheckboxInput
                  label={`Mark deliverable ${index + 1} complete`}
                  value={item.checked}
                  onChange={checked => onDeliverableChange({ ...item, checked })}
                />
                <Button
                  label={`Remove deliverable ${index + 1}`}
                  size="sm"
                  variant="ghost"
                  onClick={() => onDeliverableRemove(item.id)}
                />
              </HStack>
            </VStack>
          </Fragment>
        ))}
      </VStack>
    </VStack>
  );
}
