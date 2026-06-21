// Interactions endpoint.
//
// POST: validates the body against the goal's measurementType (the polymorphic
// result must match the goal's mode) and inserts one row.
// GET ?studentId=…  or  ?goalId=…  : returns the most-recent 50 interactions
// for the dev panel "recent interactions" tail.

import { and, asc, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { goals, interactions, persons, students } from "@/db/schema";
import {
  interactionMetadataSchema,
  measurementResultSchema,
  PROMPT_LEVELS,
  toResultColumns,
} from "@/lib/measurement";

// Exported so the unit-test file can validate without a DB round-trip.
//
// Cross-field refinement: when result.kind === 'interval' AND
// metadata.intervalRecording is provided, the result counts MUST agree with
// the per-cell detail. This prevents a future caller (CSV importer, LLM
// payload) from sending a headline `observed=6` while the cells say
// otherwise — the exporter would silently re-derive Total from cells and
// the persisted result_value column would diverge from what users see.
export const requestSchema = z
  .object({
    studentId: z.string().uuid(),
    goalId: z.string().uuid(),
    providerId: z.string().uuid().optional(), // defaults to the only seeded provider for the tenant
    promptLevel: z.enum(PROMPT_LEVELS),
    result: measurementResultSchema,
    durationMinutes: z.number().int().positive().optional(),
    setting: z.string().min(1).optional(),
    groupSize: z.number().int().positive().default(1),
    notes: z.string().optional(),
    metadata: interactionMetadataSchema.optional(),
  })
  .refine(
    (v) => {
      if (v.result.kind !== "interval" || !v.metadata?.intervalRecording) {
        return true;
      }
      const ir = v.metadata.intervalRecording;
      const observedCells = ir.cells.filter((c) => c.observed).length;
      return v.result.observed === observedCells && v.result.total === ir.intervalCount;
    },
    {
      message:
        "result.observed/total must match metadata.intervalRecording.cells",
      path: ["metadata", "intervalRecording"],
    },
  );

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_body", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const db = getDb();
  const input = parsed.data;

  // Confirm the goal exists and that the result.kind matches its measurementType.
  const goalRow = await db
    .select({
      id: goals.id,
      tenantId: goals.tenantId,
      measurementType: goals.measurementType,
    })
    .from(goals)
    .where(eq(goals.id, input.goalId))
    .limit(1);

  if (!goalRow.length) {
    return Response.json({ error: "goal_not_found" }, { status: 404 });
  }
  if (goalRow[0].measurementType !== input.result.kind) {
    return Response.json(
      {
        error: "result_kind_mismatch",
        expected: goalRow[0].measurementType,
        got: input.result.kind,
      },
      { status: 400 },
    );
  }

  // Cross-tenant check: studentId must belong to the goal's tenant.
  // Without this, a caller can attribute interactions about a student in
  // another district to a goal in this district. The student FK passes
  // (the student exists), so the DB doesn't catch it.
  const studentRow = await db
    .select({ id: students.id })
    .from(students)
    .where(
      and(
        eq(students.id, input.studentId),
        eq(students.tenantId, goalRow[0].tenantId),
      ),
    )
    .limit(1);
  if (!studentRow.length) {
    return Response.json(
      { error: "student_not_in_goal_tenant" },
      { status: 400 },
    );
  }

  let providerId = input.providerId;
  if (!providerId) {
    // Deterministic order so multi-staff tenants get stable attribution.
    // The seeded primary teacher (the first persons row by createdAt) is
    // the fallback; an explicit providerId always wins. v3+ should add a
    // provider picker in the capture column and remove the fallback.
    const fallback = await db
      .select({ id: persons.id })
      .from(persons)
      .where(eq(persons.tenantId, goalRow[0].tenantId))
      .orderBy(asc(persons.createdAt))
      .limit(1);
    if (!fallback.length) {
      return Response.json(
        { error: "no_provider_for_tenant" },
        { status: 400 },
      );
    }
    providerId = fallback[0].id;
  }

  const cols = toResultColumns(input.result);

  const [inserted] = await db
    .insert(interactions)
    .values({
      tenantId: goalRow[0].tenantId,
      studentId: input.studentId,
      goalId: input.goalId,
      providerId,
      promptLevel: input.promptLevel,
      durationMinutes: input.durationMinutes ?? null,
      setting: input.setting ?? null,
      groupSize: input.groupSize,
      resultValue: cols.resultValue,
      resultTrialsCorrect: cols.resultTrialsCorrect,
      resultTrialsTotal: cols.resultTrialsTotal,
      notes: input.notes ?? null,
      metadata: (input.metadata ?? {}) as Record<string, unknown>,
    })
    .returning();

  return Response.json({ interaction: inserted }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const studentId = sp.get("studentId");
  const goalId = sp.get("goalId");
  const limit = Math.min(Number(sp.get("limit") ?? "50"), 200);

  const db = getDb();
  const conditions = [];
  if (studentId) conditions.push(eq(interactions.studentId, studentId));
  if (goalId) conditions.push(eq(interactions.goalId, goalId));

  const rows = await db
    .select()
    .from(interactions)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(interactions.capturedAt))
    .limit(limit);

  return Response.json({ interactions: rows });
}
