import { z } from "zod";

export const jurisdictionSchema = z.enum([
  "US",
  "NY",
  "MA",
  "VA",
  "LA",
  "NC",
  "UT",
  "WA",
  "CA",
  "OTHER",
]);

export const audienceSchema = z.enum([
  "teacher",
  "administrator",
  "parent",
  "researcher",
]);

export const authorityLevelSchema = z.enum([
  "federal-law",
  "federal-regulation",
  "federal-guidance",
  "state-law",
  "state-regulation",
  "state-guidance",
  "state-form",
  "evidence-guide",
  "framework",
  "research",
  "parent-resource",
  "privacy",
  "practitioner",
  "challenge",
]);

export const rightsStatusSchema = z.enum([
  "public-domain",
  "government-work-check-required",
  "copyright-check-required",
  "link-only",
  "unknown",
]);

export const sourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  publisher: z.string().min(1),
  jurisdiction: jurisdictionSchema,
  authorityLevel: authorityLevelSchema,
  sourceType: z.string().min(1),
  rightsStatus: rightsStatusSchema,
  audiences: z.array(audienceSchema).min(1),
  topics: z.array(z.string().min(1)).min(1),
  summary: z.string().min(1),
  dateHint: z.string().nullish(),
  ingestPriority: z.number().int().min(1).max(5),
  // Optional fields for ingest pipelines.
  fullTextPdfUrl: z.string().url().nullish(),
  wwcGuideId: z.string().nullish(),
});

export type Jurisdiction = z.infer<typeof jurisdictionSchema>;
export type Audience = z.infer<typeof audienceSchema>;
export type AuthorityLevel = z.infer<typeof authorityLevelSchema>;
export type RightsStatus = z.infer<typeof rightsStatusSchema>;
export type Source = z.infer<typeof sourceSchema>;
