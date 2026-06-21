import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, withWriteRoute } from "@/lib/api/with-write-route";
import { ieps, iepVersions, students } from "@/db/schema";
import {
  FEDERAL_POSTSECONDARY_DOMAIN_KEYS,
  TEXAS_TRANSITION_ISSUE_KEYS,
  type FederalPostsecondaryDomainKey,
  type TexasTransitionIssueKey,
  type TransitionConsiderationState,
} from "@/lib/transition/checklist";
import { ageOnDate } from "@/lib/students/age";
import { getNow } from "@/lib/clock/now";

/**
 * Cluster 5 / OBL-013 + OBL-030 + OBL-031 — record the ARD team's
 * transition consideration on the active IEP version.
 *
 * The data shape is closed: keys must match the enumerated Texas issues +
 * federal domains in `lib/transition/checklist.ts`. We replace the
 * `transitionConsideration` blob wholesale rather than patching keys —
 * the editor always sends the full state.
 */
const texasEntry = z.object({
  considered: z.boolean(),
  rationale: z.string().optional(),
});
const federalEntry = z.object({
  addressed: z.boolean(),
  goalRefs: z.array(z.string().uuid()).default([]),
  measurableGoal: z.string().optional(),
});

// Zod 4's `record(enum, value)` is closed (all enum keys required). The
// editor sends partial maps, so we accept open string-keyed records and
// filter unknown keys against the canonical enum before persisting.
const bodySchema = z.object({
  texasIssues: z.record(z.string(), texasEntry).optional(),
  federalDomains: z.record(z.string(), federalEntry).optional(),
});

const TEXAS_KEY_SET: ReadonlySet<string> = new Set(TEXAS_TRANSITION_ISSUE_KEYS);
const FEDERAL_KEY_SET: ReadonlySet<string> = new Set(
  FEDERAL_POSTSECONDARY_DOMAIN_KEYS,
);

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return badRequest("invalid iep version id");
  }

  return withWriteRoute({
    schema: bodySchema,
    async handler({ tx, body, persona, tenantId, authorize, audit }) {
      const [version] = await tx
        .select({
          id: iepVersions.id,
          iepId: iepVersions.iepId,
          approvalState: iepVersions.approvalState,
        })
        .from(iepVersions)
        .where(
          and(
            eq(iepVersions.tenantId, tenantId),
            eq(iepVersions.id, id),
          ),
        )
        .limit(1);
      if (!version) return notFound("iep version not found");

      const [iep] = await tx
        .select({
          id: ieps.id,
          studentId: ieps.studentId,
          metadata: ieps.metadata,
        })
        .from(ieps)
        .where(and(eq(ieps.tenantId, tenantId), eq(ieps.id, version.iepId)))
        .limit(1);
      if (!iep) return notFound("iep not found");

      const denied = await authorize(
        { kind: "transition.consideration.record", iepVersionId: id },
        { kind: "iep_version", id },
      );
      if (denied) return denied;

      const [student] = await tx
        .select({ dob: students.dob })
        .from(students)
        .where(
          and(eq(students.tenantId, tenantId), eq(students.id, iep.studentId)),
        )
        .limit(1);

      const now = await getNow();
      const ageNow = ageOnDate(student?.dob ?? null, now);
      if (ageNow == null) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: "student dob not on file — cannot record transition consideration",
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }
      if (ageNow < 14) {
        return new Response(
          JSON.stringify({
            ok: false,
            reason: `student is ${ageNow} — transition consideration applies at age 14`,
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ) as unknown as object;
      }

      // Transition consideration is stored on the parent IEP's metadata
      // (jsonb already on `ieps`). Persists across version rollovers so a
      // re-finalized IEP doesn't lose the ARD's prior consideration record.
      const priorMetadata = (iep.metadata ?? {}) as Record<string, unknown>;
      const rawTexas = body.texasIssues ?? {};
      const rawFederal = body.federalDomains ?? {};
      const texasIssues: TransitionConsiderationState["texasIssues"] = {};
      for (const [k, v] of Object.entries(rawTexas)) {
        if (v && TEXAS_KEY_SET.has(k)) {
          texasIssues[k as TexasTransitionIssueKey] = v;
        }
      }
      const federalDomains: TransitionConsiderationState["federalDomains"] = {};
      for (const [k, v] of Object.entries(rawFederal)) {
        if (v && FEDERAL_KEY_SET.has(k)) {
          federalDomains[k as FederalPostsecondaryDomainKey] = v;
        }
      }
      const nextConsideration: TransitionConsiderationState = {
        texasIssues,
        federalDomains,
        updatedAt: new Date().toISOString(),
        updatedBy: persona.personId,
      };
      const nextMetadata = {
        ...priorMetadata,
        transitionConsideration: nextConsideration,
      };

      await tx
        .update(ieps)
        .set({ metadata: nextMetadata })
        .where(eq(ieps.id, iep.id));

      const texasCount = (
        Object.values(texasIssues) as Array<z.infer<typeof texasEntry> | undefined>
      ).filter((v) => v?.considered === true).length;
      const federalCount = (
        Object.values(federalDomains) as Array<
          z.infer<typeof federalEntry> | undefined
        >
      ).filter((v) => v?.addressed === true).length;

      const { auditId } = await audit({
        action: "transition.consideration_recorded",
        resourceKind: "iep_version",
        resourceId: id,
        after: {
          texasCount,
          federalCount,
          ageNow,
        },
        metadata: {
          iepVersionId: id,
          iepId: iep.id,
          studentId: iep.studentId,
          ageNow,
          texasCount,
          federalCount,
        },
        emitDomainEvent: true,
      });

      return {
        ok: true,
        transitionConsideration: nextConsideration,
        auditId,
      };
    },
  })(req);
}
