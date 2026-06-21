import { z } from "zod";

// Shared field shape for goal create + update. Length caps prevent a
// single trusted operator from ballooning the goals table; refinements
// reject whitespace-only entries (`.min(1)` accepts "   ").

const DOMAIN_MAX = 80;
const STATEMENT_MAX = 2000;
const FIELD_MAX = 1000;
const NARRATIVE_MAX = 500;
const CADENCE_MAX = 200;

const boundedNullable = (max: number, label: string) =>
  z
    .string()
    .max(max, `${label} too long (${max} char limit)`)
    .nullable();

export const goalFieldsSchema = z.object({
  domain: z
    .string()
    .max(DOMAIN_MAX, `domain too long (${DOMAIN_MAX} char limit)`)
    .refine((s) => s.trim().length > 0, "domain is required"),
  statement: z
    .string()
    .max(STATEMENT_MAX, `statement too long (${STATEMENT_MAX} char limit)`)
    .refine((s) => s.trim().length > 0, "statement is required"),
  baseline: boundedNullable(FIELD_MAX, "baseline"),
  target: boundedNullable(FIELD_MAX, "target"),
  measurementMethod: boundedNullable(FIELD_MAX, "measurement method"),
  reportingCadence: boundedNullable(CADENCE_MAX, "reporting cadence"),
  ownerId: z.string().uuid().nullable(),
  timeframe: boundedNullable(NARRATIVE_MAX, "timeframe"),
  conditions: boundedNullable(NARRATIVE_MAX, "conditions"),
  behavior: boundedNullable(NARRATIVE_MAX, "behavior"),
  criterion: boundedNullable(NARRATIVE_MAX, "criterion"),
});

export const goalCreateSchema = goalFieldsSchema.extend({
  iepVersionId: z.string().uuid(),
});

export const goalUpdateSchema = goalFieldsSchema.extend({
  goalId: z.string().uuid(),
  expectedUpdatedAt: z.string().datetime(),
});

export type GoalFieldsInput = z.infer<typeof goalFieldsSchema>;
export type GoalCreateInput = z.infer<typeof goalCreateSchema>;
export type GoalUpdateInput = z.infer<typeof goalUpdateSchema>;
