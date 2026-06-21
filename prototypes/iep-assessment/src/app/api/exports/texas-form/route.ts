// POST /api/exports/texas-form
//
// Streams a filled Texas SPED Support PDF (application/pdf) for one of three
// scopes:
//
//   { scope: "interaction", id }           — one captured session, one row.
//   { scope: "goal",        id, range? }   — every interaction for a goal,
//                                            many rows on the same template.
//   { scope: "student",     id, range? }   — every goal for a student bundled
//                                            into one multi-section PDF.
//
// `range` is optional `{ from?: ISODate, to?: ISODate }`. Default range is
// "no bound" — every interaction the goal/student has. Callers (the goal
// detail page, etc.) can constrain it.
//
// Behavior-domain interactions whose metadata.abc is populated produce an
// extra ABC sheet appended to the per-goal PDF. The student-scope packet
// builds one filled doc per goal then merges via copyPages.
//
// Privacy: PDFs contain student names by definition. Don't log request
// bodies or response bytes anywhere.

import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { PDFDocument } from "pdf-lib";
import { getDb } from "@/db/client";
import { goals, iepVersions, ieps, interactions, persons, students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import {
  toTexasRow,
  type TexasExportGoal,
  type TexasExportInteraction,
  type TexasExportRow,
} from "@/lib/texas-export";
import {
  fillTexasForm,
  templateForMeasurementType,
  type FillHeader,
  type TemplateKey,
} from "@/lib/pdf/fill-texas-form";
import type { MeasurementType, PromptLevel } from "@/lib/measurement";
import { DEBUG } from "@/lib/debug";

// Force Node runtime — fs is required to read the PDF templates from disk.
// Without this hint, a future migration to edge would silently break.
export const runtime = "nodejs";

const requestSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("interaction"),
    id: z.string().uuid(),
  }),
  z.object({
    scope: z.literal("goal"),
    id: z.string().uuid(),
    range: z
      .object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
      })
      .optional(),
  }),
  z.object({
    scope: z.literal("student"),
    id: z.string().uuid(),
    range: z
      .object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
      })
      .optional(),
  }),
]);

type GoalRow = {
  id: string;
  domain: string;
  statement: string;
  measurementType: string;
  studentId: string;
};

type InteractionRow = {
  id: string;
  goalId: string;
  capturedAt: Date;
  setting: string | null;
  promptLevel: string;
  resultValue: string | null;
  resultTrialsCorrect: number | null;
  resultTrialsTotal: number | null;
  durationMinutes: number | null;
  groupSize: number;
  notes: string | null;
  metadata: Record<string, unknown>;
  studentDisplay: string;
  providerDisplay: string;
};

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_body", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const input = parsed.data;

  if (input.scope === "interaction") {
    const row = await loadOneInteraction(db, tenantId, input.id);
    if (!row) return notFound();
    const goal = await loadGoalById(db, tenantId, row.goalId);
    if (!goal) return notFound();
    const studentName = await loadStudentDisplay(db, tenantId, goal.studentId);
    DEBUG("export.texas", "scope=interaction loaded", () => ({
      interactionId: row.id,
      goalId: goal.id,
      goalDomain: goal.domain,
      measurementType: goal.measurementType,
      hasMetadata: !!row.metadata && Object.keys(row.metadata).length > 0,
      metadataKeys: Object.keys(row.metadata ?? {}),
    }));
    const bytes = await renderForGoal(goal, [row], studentName);
    return pdfResponse(bytes, filename(goal, studentName, "session"));
  }

  if (input.scope === "goal") {
    const goal = await loadGoalById(db, tenantId, input.id);
    if (!goal) return notFound();
    const rowsForGoal = await loadInteractionsForGoal(
      db,
      tenantId,
      goal.id,
      input.range,
    );
    const studentName = await loadStudentDisplay(db, tenantId, goal.studentId);
    DEBUG("export.texas", "scope=goal loaded", () => ({
      goalId: goal.id,
      goalDomain: goal.domain,
      measurementType: goal.measurementType,
      rowCount: rowsForGoal.length,
      range: input.range ?? null,
    }));
    const bytes = await renderForGoal(goal, rowsForGoal, studentName);
    return pdfResponse(bytes, filename(goal, studentName, "goal"));
  }

  // scope === "student"
  const studentName = await loadStudentDisplay(db, tenantId, input.id);
  if (!studentName) return notFound();
  const studentGoals = await loadGoalsForStudent(db, tenantId, input.id);
  if (studentGoals.length === 0) {
    return Response.json(
      { error: "no_goals_for_student" },
      { status: 404 },
    );
  }

  const packet = await PDFDocument.create();
  let goalsWithData = 0;
  for (const g of studentGoals) {
    const rowsForGoal = await loadInteractionsForGoal(
      db,
      tenantId,
      g.id,
      input.range,
    );
    // Skip goals with zero captured data — including them would just append
    // a blank template page per goal. If the user wants the blank template
    // they can use the per-goal export.
    if (rowsForGoal.length === 0) continue;
    goalsWithData++;
    const sectionBytes = await renderForGoal(g, rowsForGoal, studentName);
    const sectionDoc = await PDFDocument.load(sectionBytes);
    const pages = await packet.copyPages(
      sectionDoc,
      sectionDoc.getPageIndices(),
    );
    for (const p of pages) packet.addPage(p);
  }
  DEBUG("export.texas", "scope=student loaded", () => ({
    studentId: input.id,
    goalCount: studentGoals.length,
    goalsWithData,
    range: input.range ?? null,
  }));

  // Empty packet would yield a 0-page PDF that opens as "blank" — refuse
  // explicitly so the UI can surface the right error instead of handing the
  // user a malformed file.
  if (goalsWithData === 0) {
    return Response.json(
      {
        error: "no_captured_data_for_student",
        message:
          "No interactions captured for any goal in the requested range. Capture at least one session, then try again.",
      },
      { status: 404 },
    );
  }
  const bytes = await packet.save();
  return pdfResponse(bytes, `texas-packet-${slug(studentName)}-${today()}.pdf`);
}

// ─── Loaders ───────────────────────────────────────────────────────────────

async function loadOneInteraction(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  id: string,
): Promise<InteractionRow | null> {
  const rows = await db
    .select({
      id: interactions.id,
      goalId: interactions.goalId,
      capturedAt: interactions.capturedAt,
      setting: interactions.setting,
      promptLevel: interactions.promptLevel,
      resultValue: interactions.resultValue,
      resultTrialsCorrect: interactions.resultTrialsCorrect,
      resultTrialsTotal: interactions.resultTrialsTotal,
      durationMinutes: interactions.durationMinutes,
      groupSize: interactions.groupSize,
      notes: interactions.notes,
      metadata: interactions.metadata,
      studentDisplay: students.preferredName,
      studentLegal: students.legalName,
      providerDisplay: persons.displayName,
    })
    .from(interactions)
    .innerJoin(students, eq(students.id, interactions.studentId))
    .innerJoin(persons, eq(persons.id, interactions.providerId))
    .where(
      and(eq(interactions.id, id), eq(interactions.tenantId, tenantId)),
    )
    .limit(1);
  if (!rows.length) return null;
  const r = rows[0];
  return {
    id: r.id,
    goalId: r.goalId,
    capturedAt: r.capturedAt,
    setting: r.setting,
    promptLevel: r.promptLevel,
    resultValue: r.resultValue !== null ? String(r.resultValue) : null,
    resultTrialsCorrect: r.resultTrialsCorrect,
    resultTrialsTotal: r.resultTrialsTotal,
    durationMinutes: r.durationMinutes,
    groupSize: r.groupSize,
    notes: r.notes,
    metadata: r.metadata as Record<string, unknown>,
    studentDisplay: r.studentDisplay || r.studentLegal,
    providerDisplay: r.providerDisplay,
  };
}

async function loadInteractionsForGoal(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  goalId: string,
  range?: { from?: string; to?: string },
): Promise<InteractionRow[]> {
  const conditions = [
    eq(interactions.goalId, goalId),
    eq(interactions.tenantId, tenantId),
  ];
  if (range?.from) conditions.push(gte(interactions.capturedAt, new Date(range.from)));
  if (range?.to) conditions.push(lte(interactions.capturedAt, new Date(range.to)));

  const rows = await db
    .select({
      id: interactions.id,
      goalId: interactions.goalId,
      capturedAt: interactions.capturedAt,
      setting: interactions.setting,
      promptLevel: interactions.promptLevel,
      resultValue: interactions.resultValue,
      resultTrialsCorrect: interactions.resultTrialsCorrect,
      resultTrialsTotal: interactions.resultTrialsTotal,
      durationMinutes: interactions.durationMinutes,
      groupSize: interactions.groupSize,
      notes: interactions.notes,
      metadata: interactions.metadata,
      studentDisplay: students.preferredName,
      studentLegal: students.legalName,
      providerDisplay: persons.displayName,
    })
    .from(interactions)
    .innerJoin(students, eq(students.id, interactions.studentId))
    .innerJoin(persons, eq(persons.id, interactions.providerId))
    .where(and(...conditions))
    .orderBy(asc(interactions.capturedAt));

  return rows.map((r) => ({
    id: r.id,
    goalId: r.goalId,
    capturedAt: r.capturedAt,
    setting: r.setting,
    promptLevel: r.promptLevel,
    resultValue: r.resultValue !== null ? String(r.resultValue) : null,
    resultTrialsCorrect: r.resultTrialsCorrect,
    resultTrialsTotal: r.resultTrialsTotal,
    durationMinutes: r.durationMinutes,
    groupSize: r.groupSize,
    notes: r.notes,
    metadata: r.metadata as Record<string, unknown>,
    studentDisplay: r.studentDisplay || r.studentLegal,
    providerDisplay: r.providerDisplay,
  }));
}

async function loadGoalById(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  goalId: string,
): Promise<GoalRow | null> {
  // Walk goal → iepVersion → iep → student to get studentId. Tenant
  // constraint is on every table in the chain so cross-tenant reads cannot
  // slip through.
  const [r] = await db
    .select({
      id: goals.id,
      domain: goals.domain,
      statement: goals.statement,
      measurementType: goals.measurementType,
      studentId: ieps.studentId,
    })
    .from(goals)
    .innerJoin(iepVersions, eq(iepVersions.id, goals.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(goals.id, goalId),
        eq(goals.tenantId, tenantId),
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.tenantId, tenantId),
      ),
    )
    .limit(1);
  if (!r) return null;
  return {
    id: r.id,
    domain: r.domain,
    statement: r.statement,
    measurementType: r.measurementType,
    studentId: r.studentId,
  };
}

async function loadGoalsForStudent(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  studentId: string,
): Promise<GoalRow[]> {
  const rows = await db
    .select({
      id: goals.id,
      domain: goals.domain,
      statement: goals.statement,
      measurementType: goals.measurementType,
      studentId: ieps.studentId,
    })
    .from(goals)
    .innerJoin(iepVersions, eq(iepVersions.id, goals.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(goals.tenantId, tenantId),
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(asc(goals.id));
  return rows.map((r) => ({
    id: r.id,
    domain: r.domain,
    statement: r.statement,
    measurementType: r.measurementType,
    studentId: r.studentId,
  }));
}

async function loadStudentDisplay(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  studentId: string,
): Promise<string> {
  const [s] = await db
    .select({
      legal: students.legalName,
      preferred: students.preferredName,
    })
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
    .limit(1);
  return s?.preferred || s?.legal || "Student";
}

// ─── Render ────────────────────────────────────────────────────────────────

async function renderForGoal(
  goal: GoalRow,
  rows: InteractionRow[],
  studentName: string,
): Promise<Uint8Array> {
  const tGoal: TexasExportGoal = {
    statement: goal.statement,
    domain: goal.domain as TexasExportGoal["domain"],
    measurementType: goal.measurementType as MeasurementType,
  };
  const exportRows: TexasExportRow[] = rows.map((r) =>
    toTexasRow(toTexasInteraction(r), tGoal, { texas: "strict" }),
  );

  // Behavior-domain rows whose metadata carries ABC become a separate ABC
  // sheet appended after the primary form. Keeps both surfaces complete.
  const abcRows: TexasExportRow[] =
    goal.domain === "behavior"
      ? rows
          .filter((r) => r.metadata && typeof r.metadata === "object" && (r.metadata as Record<string, unknown>).abc)
          .map((r) => toTexasRow(toTexasInteraction(r), tGoal, { texas: "strict" }))
      : [];

  const template: TemplateKey = templateForMeasurementType(tGoal.measurementType);
  const header: FillHeader = {
    studentDisplay: studentName,
    goalStatement: goal.statement,
    targetBehavior: goal.statement,
    providerDisplay: rows[0]?.providerDisplay,
  };

  return await fillTexasForm({
    template,
    header,
    rows: exportRows,
    appendAbcRows: abcRows,
    appendAbcHeader: header,
  });
}

function toTexasInteraction(r: InteractionRow): TexasExportInteraction {
  return {
    capturedAt: r.capturedAt,
    setting: r.setting,
    promptLevel: r.promptLevel as PromptLevel,
    resultValue: r.resultValue,
    resultTrialsCorrect: r.resultTrialsCorrect,
    resultTrialsTotal: r.resultTrialsTotal,
    durationMinutes: r.durationMinutes,
    groupSize: r.groupSize,
    notes: r.notes,
    metadata: r.metadata,
    studentDisplay: r.studentDisplay,
    providerDisplay: r.providerDisplay,
  };
}

// ─── Response helpers ──────────────────────────────────────────────────────

function pdfResponse(bytes: Uint8Array, filename: string): Response {
  // Wrap pdf-lib's Uint8Array in a Blob before handing it to Response. The
  // Web Response constructor accepts Uint8Array in spec, but some Next.js
  // 16 runtime paths re-serialize the body and the bare typed array can
  // come out empty on the wire. Blob has a documented contract for binary
  // bodies and lets us set Content-Length explicitly.
  const blob = new Blob([bytes as unknown as ArrayBuffer], {
    type: "application/pdf",
  });
  DEBUG("export.texas", "pdfResponse", () => ({
    filename,
    bytes: blob.size,
  }));
  return new Response(blob, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(blob.size),
      "Cache-Control": "no-store",
    },
  });
}

function notFound() {
  return Response.json({ error: "not_found" }, { status: 404 });
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function filename(goal: GoalRow, studentName: string, kind: "session" | "goal"): string {
  const template = templateForMeasurementType(
    goal.measurementType as MeasurementType,
  );
  const tag = kind === "session" ? "session" : "goal";
  return `texas-${template}-${slug(studentName)}-${tag}-${today()}.pdf`;
}
