import { z } from "zod";

export const projectTypes = ["website", "app", "design", "marketing", "other"] as const;
export const projectTypeSchema = z.enum(projectTypes);
export const reviewInputSchema = z.object({
  request: z.string().min(1).max(5000).refine(value => value.trim().length > 0, "Enter a client request."),
  projectType: projectTypeSchema.optional(),
});
export const evidenceSchema = z.object({
  quote: z.string().min(1),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});
export const findingSchema = z.object({
  id: z.string(),
  status: z.enum(["confirmed", "unclear", "missing"]),
  title: z.string(),
  reason: z.string(),
  evidence: evidenceSchema.nullable(),
});
export const questionSchema = z.object({ id: z.string(), text: z.string(), reason: z.string() });
export const deliverableSchema = z.object({ id: z.string(), text: z.string(), checked: z.boolean() });
export const reviewSchema = z.object({
  projectType: projectTypeSchema,
  mode: z.enum(["rules-only", "gemini"]),
  findings: z.array(findingSchema),
  questions: z.array(questionSchema),
  brief: z.string(),
  deliverables: z.array(deliverableSchema),
});
export type ProjectType = z.infer<typeof projectTypeSchema>;
export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Deliverable = z.infer<typeof deliverableSchema>;
export type Review = z.infer<typeof reviewSchema>;
