"use client";

import { Fragment } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { exportQuestions } from "../lib/review/brief";
import type { Review } from "../lib/review/schema";
import { ExportControls } from "./ExportControls";

export function QuestionsEditor({ review, onChange }: {
  review: Review;
  onChange: (questions: Review["questions"]) => void;
}) {
  const questions = review.questions;

  function moveQuestion(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (next < 0 || next >= questions.length) return;

    const ordered = [...questions];
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
    onChange(ordered);
  }

  return (
    <VStack gap={4}>
      <Text color="secondary" as="p">Edit the questions and put the most important decisions first.</Text>
      <ExportControls
        label="questions"
        canCopy={questions.some(question => Boolean(question.text.trim()))}
        serialize={format => exportQuestions(review, format)}
      />
      <HStack>
        <Button
          label="Add question"
          size="sm"
          onClick={() => onChange([...questions, { id: crypto.randomUUID(), text: "", reason: "" }])}
        />
      </HStack>
      <VStack gap={3}>
        {!questions.length && <Text color="secondary" as="p">No questions yet.</Text>}
        {questions.map((question, index) => (
          <Fragment key={question.id}>
            <Divider />
            <VStack gap={2} as="article">
              <TextArea
                label={`Question ${index + 1}`}
                value={question.text}
                onChange={text => onChange(questions.map(item => item.id === question.id ? { ...item, text } : item))}
                rows={2}
                placeholder="What do you need the client to decide?"
                hasAutoFocus={question.text === ""}
              />
              {question.reason && <Text as="p" type="supporting" color="secondary">{question.reason}</Text>}
              <HStack gap={1} wrap="wrap">
                <IconButton
                  label={`Move question ${index + 1} up`}
                  tooltip="Move up"
                  icon={<Icon icon="arrowUp" size="sm" />}
                  size="sm"
                  isDisabled={index === 0}
                  onClick={() => moveQuestion(index, -1)}
                />
                <IconButton
                  label={`Move question ${index + 1} down`}
                  tooltip="Move down"
                  icon={<Icon icon="arrowDown" size="sm" />}
                  size="sm"
                  isDisabled={index === questions.length - 1}
                  onClick={() => moveQuestion(index, 1)}
                />
                <Button
                  label={`Remove question ${index + 1}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange(questions.filter(item => item.id !== question.id))}
                />
              </HStack>
            </VStack>
          </Fragment>
        ))}
      </VStack>
    </VStack>
  );
}
