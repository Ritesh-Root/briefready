"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";

type Format = "text" | "markdown";

const formatOptions = [
  { value: "text", label: "Plain text" },
  { value: "markdown", label: "Markdown" },
];

export function ExportControls({
  label,
  canCopy,
  serialize,
}: {
  label: "brief" | "questions";
  canCopy: boolean;
  serialize: (format: Format) => string;
}) {
  const [format, setFormat] = useState<Format>("text");
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState<string | null>(null);

  async function copy() {
    const text = serialize(format);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setManualCopy(null);
    } catch {
      setCopied(false);
      setManualCopy(text);
    }
  }

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="end" wrap="wrap">
        <Selector
          label="Export format"
          value={format}
          options={formatOptions}
          onChange={value => {
            setFormat(value === "markdown" ? "markdown" : "text");
            setCopied(false);
            setManualCopy(null);
          }}
          width="10rem"
        />
        <Button
          label={`Copy ${label}`}
          variant="primary"
          icon={<Icon icon={copied ? "checkDouble" : "copy"} size="sm" />}
          onClick={copy}
          isDisabled={!canCopy}
        />
      </HStack>
      <output aria-live="polite">
        {copied && <Text type="supporting" color="secondary">{label === "brief" ? "Brief" : "Questions"} copied.</Text>}
      </output>
      {manualCopy !== null && (
        <VStack gap={2}>
          <Banner status="info" title="Select and copy the export below." />
          <TextArea
            label="Export text"
            value={manualCopy}
            isReadOnly
            rows={5}
            hasAutoFocus
            onFocus={event => event.currentTarget.select()}
          />
        </VStack>
      )}
    </VStack>
  );
}
