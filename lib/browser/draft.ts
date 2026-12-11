import { z } from "zod";
import { projectTypeSchema, reviewSchema } from "../review/schema";

const inputSchema = z.object({
  request: z.string(),
  projectType: projectTypeSchema.nullable(),
  maskContactDetails: z.boolean(),
});

const draftSchema = inputSchema.extend({
  session: z.object({
    input: inputSchema,
    review: reviewSchema,
    hasManualEdits: z.boolean(),
    hasEditedBrief: z.boolean(),
    editedDeliverableIds: z.array(z.string()),
  }).nullable(),
  tab: z.enum(["findings", "brief", "questions"]),
});

const storedDraftSchema = z.object({ version: z.literal(1), draft: draftSchema });
const storageKey = "briefready-draft";

export type Draft = z.infer<typeof draftSchema>;
export type DraftInput = z.infer<typeof inputSchema>;

export const emptyDraft: Draft = {
  request: "",
  projectType: null,
  maskContactDetails: true,
  session: null,
  tab: "findings",
};

export function readDraft(): Draft | null {
  try {
    const item = window.localStorage.getItem(storageKey);
    if (!item) return null;

    const stored = storedDraftSchema.safeParse(JSON.parse(item));
    return stored.success ? stored.data.draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft): boolean {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, draft }));
    return true;
  } catch {
    return false;
  }
}

export function removeDraft(): boolean {
  try {
    window.localStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}
