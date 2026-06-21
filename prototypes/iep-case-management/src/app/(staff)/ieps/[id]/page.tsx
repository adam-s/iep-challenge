import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  graphEdges,
  ieps,
  iepVersions,
  persons,
  servicePlans,
  students,
  supportObligations,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getNow } from "@/lib/clock/now";
import {
  ChecksPanel,
  OutstandingOrdersPanel,
  VitalsTrendStrip,
  type OrderItem,
  type TrendStatus,
} from "@/components/primitives";
import { listMissingNotices } from "@/db/queries/compliance";
import {
  GOAL_FIELDS,
  validateIepGoals,
  type GoalField,
} from "@/lib/iep/goals/validate";
import { FinalizeIepVersionButton } from "./FinalizeIepVersionButton";
import { MarkImplementingButton } from "./MarkImplementingButton";
import { FlagForRevisionButton } from "./FlagForRevisionButton";

export default async function IepDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const today = await getNow();
  const db = getDb();

  // The version + its iep + studentId.
  const [version] = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      summary: iepVersions.summary,
      approvalState: iepVersions.approvalState,
      implementationEffectiveAt: iepVersions.implementationEffectiveAt,
      metadata: iepVersions.metadata,
      iepId: ieps.id,
      studentId: ieps.studentId,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
    .limit(1);
  if (!version) return null;

  // Student metadata — drives the autism / VI supplement gating.
  const [studentRow] = await db
    .select({ metadata: students.metadata })
    .from(students)
    .where(eq(students.id, version.studentId))
    .limit(1);
  const primaryDisability = (
    studentRow?.metadata as { primaryDisability?: string } | undefined
  )?.primaryDisability;
  const needsAutismSupplement = primaryDisability === "autism";
  const needsViSupplement = primaryDisability === "visual_impairment";
  const versionMeta = (version.metadata ?? {}) as {
    autismSupplement?: { recordedAt?: string };
    viSupplement?: { recordedAt?: string };
  };
  const autismSupplementRecorded = !!versionMeta.autismSupplement;
  const viSupplementRecorded = !!versionMeta.viSupplement;

  // Goals + measurements (most recent 8 per goal, oldest-first for sparkline).
  const goalRows = await db
    .select()
    .from(goals)
    .where(
      and(eq(goals.tenantId, tenantId), eq(goals.iepVersionId, version.id)),
    );
  const goalIds = goalRows.map((g) => g.id);
  const measurements = goalIds.length
    ? await db
        .select()
        .from(goalMeasurements)
        .where(
          and(
            eq(goalMeasurements.tenantId, tenantId),
            inArray(goalMeasurements.goalId, goalIds),
          ),
        )
        .orderBy(desc(goalMeasurements.capturedAt))
    : [];
  const measurementsByGoal = new Map<
    string,
    Array<{ capturedAt: string; value: string | null }>
  >();
  for (const m of measurements) {
    const arr = measurementsByGoal.get(m.goalId) ?? [];
    arr.push({ capturedAt: m.capturedAt.toISOString(), value: m.value });
    measurementsByGoal.set(m.goalId, arr);
  }

  // Services + supports.
  const services = await db
    .select()
    .from(servicePlans)
    .where(
      and(
        eq(servicePlans.tenantId, tenantId),
        eq(servicePlans.iepVersionId, version.id),
      ),
    );
  const supports = await db
    .select()
    .from(supportObligations)
    .where(
      and(
        eq(supportObligations.tenantId, tenantId),
        eq(supportObligations.iepVersionId, version.id),
      ),
    );

  // Version chain (releases/tags equivalent).
  const versionChain = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      supersededAt: iepVersions.supersededAt,
      approvalState: iepVersions.approvalState,
    })
    .from(iepVersions)
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.iepId, version.iepId),
      ),
    )
    .orderBy(desc(iepVersions.versionNumber));

  // Watchers — people MUST_BE_INFORMED_OF this version.
  const watcherEdges = await db
    .select({
      personId: graphEdges.subjectId,
      sourceBasis: graphEdges.sourceBasis,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.objectId, version.id),
      ),
    );
  const watcherIds = watcherEdges.map((w) => w.personId);
  const watchers = watcherIds.length
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(inArray(persons.id, watcherIds))
    : [];

  // Outstanding orders for this version: missing notice acknowledgements.
  const missingAll = await listMissingNotices(tenantId);
  const missingForVersion = missingAll.filter(
    (m) => m.iepVersionId === version.id,
  );
  const orders: OrderItem[] = missingForVersion.map((m) => ({
    headline: `Awaiting acknowledgement · ${m.recipientName}`,
    detail: m.deliveredAt
      ? "Notice delivered, no response yet."
      : "Notice has not been delivered yet.",
    placedAt: m.deliveredAt ?? undefined,
    status: m.deliveredAt ? "warning" : "info",
    href: `/ieps/${version.id}/notify`,
  }));

  // OBL-011 / OBL-033 — structural validation. Drives the per-goal
  // ChecksPanel, the rollup at top, and the disabled state of the finalize
  // button.
  const validation = validateIepGoals({
    goals: goalRows,
    servicePlans: services,
  });
  const perGoalById = new Map(validation.perGoal.map((p) => [p.goalId, p.result]));
  const goalsPassing = validation.perGoal.filter((p) => p.result.ok).length;
  const failingGoalCount = goalRows.length - goalsPassing;
  const unlinkedCount = validation.linkage.ok
    ? 0
    : validation.linkage.unlinkedServicePlanIds.length;
  const isDraft = version.approvalState === "draft";

  // Group goals by domain.
  const domains = new Map<string, typeof goalRows>();
  for (const g of goalRows) {
    const d = g.domain || "Other";
    const arr = domains.get(d) ?? [];
    arr.push(g);
    domains.set(d, arr);
  }

  return (
    <div className="mx-auto w-full max-w-[80rem] px-6 py-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          {/* Properties strip */}
          <PropertiesStrip
            effectiveAt={version.effectiveAt}
            renewalDue={version.annualReviewDueAt}
            today={today}
            goalCount={goalRows.length}
            domainCount={domains.size}
            serviceCount={services.length}
            supportCount={supports.length}
          />

          {/* Structural validation rollup — OBL-011 / OBL-033. Always shown
              so case managers can see structural state at a glance. Finalize
              button only renders for draft versions. */}
          {goalRows.length > 0 ? (
            <FinalizeBar
              isDraft={isDraft}
              versionId={version.id}
              ok={validation.ok}
              goalsTotal={goalRows.length}
              goalsPassing={goalsPassing}
              failingGoalCount={failingGoalCount}
              unlinkedCount={unlinkedCount}
              servicesTotal={services.length}
            />
          ) : null}

          {/* OBL-008 — once finalized, surface the implementation-underway
              stamp so the CM can declare a start date (or see the existing
              one). Only renders for effective versions. */}
          {version.approvalState === "effective" ? (
            <div className="flex justify-end">
              <MarkImplementingButton
                versionId={version.id}
                alreadyStamped={!!version.implementationEffectiveAt}
                stampedAt={
                  version.implementationEffectiveAt
                    ? version.implementationEffectiveAt.toISOString()
                    : null
                }
              />
            </div>
          ) : null}

          {/* OBL-025 / OBL-026 — Texas IEP supplements. The link surfaces
              only when the student's primary disability is autism or VI;
              the recorded indicator confirms the supplement was captured
              for this version. */}
          {needsAutismSupplement || needsViSupplement ? (
            <section
              aria-label="Required supplements"
              className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
            >
              <h2 className="text-label uppercase tracking-wide text-fg-subtle">
                Required supplements
              </h2>
              {needsAutismSupplement ? (
                <p className="flex items-baseline justify-between text-label">
                  <span className="text-fg-default">
                    Autism supplement (19 TAC §89.1055(g) — 11 strategies){" "}
                    {autismSupplementRecorded ? (
                      <span className="ml-1 text-status-ok-fg">
                        ✓ recorded
                      </span>
                    ) : (
                      <span className="ml-1 text-status-overdue-fg">
                        not yet recorded
                      </span>
                    )}
                  </span>
                  <Link
                    href={`/ieps/${version.id}/autism-supplement`}
                    className="text-status-info-fg hover:underline"
                  >
                    {autismSupplementRecorded ? "Update" : "Open"} →
                  </Link>
                </p>
              ) : null}
              {needsViSupplement ? (
                <p className="flex items-baseline justify-between text-label">
                  <span className="text-fg-default">
                    VI supplement (TEC §30.002(f) — braille + ECC){" "}
                    {viSupplementRecorded ? (
                      <span className="ml-1 text-status-ok-fg">
                        ✓ recorded
                      </span>
                    ) : (
                      <span className="ml-1 text-status-overdue-fg">
                        not yet recorded
                      </span>
                    )}
                  </span>
                  <Link
                    href={`/ieps/${version.id}/vi-supplement`}
                    className="text-status-info-fg hover:underline"
                  >
                    {viSupplementRecorded ? "Update" : "Open"} →
                  </Link>
                </p>
              ) : null}
            </section>
          ) : null}

          {version.summary ? (
            <section className="space-y-1.5">
              <h2 className="text-label uppercase tracking-wide text-fg-subtle">
                Present levels
              </h2>
              <p className="text-body text-fg-default">{version.summary}</p>
            </section>
          ) : null}

          {/* Goals */}
          <section aria-label="Goals" className="space-y-6">
            <h2 className="text-title font-heading text-fg-default">Goals</h2>
            {goalRows.length === 0 ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-label text-fg-muted">
                No goals on this version.
              </p>
            ) : (
              [...domains.entries()].map(([domain, gs]) => (
                <div key={domain} className="space-y-2">
                  <h3 className="text-label uppercase tracking-wide text-fg-subtle">
                    {prettyDomain(domain)}
                  </h3>
                  <div className="space-y-3">
                    {gs.map((g) => {
                      const ms = (measurementsByGoal.get(g.id) ?? [])
                        .slice(0, 8)
                        .reverse();
                      const newest = ms[ms.length - 1]?.capturedAt;
                      const daysSince = newest
                        ? Math.floor(
                            (today.getTime() - new Date(newest).getTime()) /
                              86_400_000,
                          )
                        : null;
                      const status: TrendStatus =
                        daysSince == null
                          ? "info"
                          : daysSince > 21
                            ? "overdue"
                            : daysSince > 7
                              ? "warning"
                              : "ok";
                      const result = perGoalById.get(g.id) ?? { ok: true };
                      const passing = result.ok
                        ? GOAL_FIELDS.length
                        : GOAL_FIELDS.length - result.missing.length;
                      const checkItems = GOAL_FIELDS.map((f) => ({
                        label: GOAL_FIELD_LABEL[f],
                        ok: result.ok || !result.missing.includes(f),
                      }));
                      return (
                        <article
                          key={g.id}
                          className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
                        >
                          <p className="text-body text-fg-default">
                            {g.statement}
                          </p>
                          <VitalsTrendStrip
                            points={ms}
                            target={g.target}
                            daysSinceLastCapture={daysSince}
                            status={status}
                          />
                          <ChecksPanel
                            total={GOAL_FIELDS.length}
                            passing={passing}
                            items={checkItems}
                          />
                          <div className="flex justify-end">
                            <FlagForRevisionButton
                              studentId={version.studentId}
                              goalId={g.id}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Services */}
          <section aria-label="Services" className="space-y-3">
            <h2 className="text-title font-heading text-fg-default">Services</h2>
            {services.length === 0 ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-label text-fg-muted">
                No services on this version.
              </p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
                {services.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-baseline gap-3 border-b border-border-hairline px-4 py-3 last:border-b-0"
                  >
                    <span className="text-body font-medium text-fg-default">
                      {prettyService(s.serviceType)}
                    </span>
                    <span className="font-numeric text-label text-fg-muted">
                      {s.minutes ? `${s.minutes} min` : "—"}
                      {s.frequency ? ` · ${s.frequency}` : ""}
                    </span>
                    {s.location ? (
                      <span className="ml-auto text-label text-fg-subtle">
                        {s.location}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Supports */}
          <section aria-label="Supports" className="space-y-3">
            <h2 className="text-title font-heading text-fg-default">
              Accommodations &amp; supports
            </h2>
            {supports.length === 0 ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-label text-fg-muted">
                No supports on this version.
              </p>
            ) : (
              <ul className="space-y-2">
                {supports.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-lg border border-border-hairline bg-bg-surface p-3"
                  >
                    <p className="text-body text-fg-default">{s.description}</p>
                    {(s.frequency || s.settingScope) && (
                      <p className="mt-1 text-label text-fg-muted">
                        {[s.settingScope, s.frequency]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <Link
            href={`/ieps/${version.id}/print`}
            className="text-label text-status-info-fg hover:underline print:hidden"
            data-print-hide
          >
            Open print view →
          </Link>
          <OutstandingOrdersPanel
            heading="Notices"
            items={orders}
            emptyLabel="All notices acknowledged."
          />
          <VersionChain
            currentId={version.id}
            chain={versionChain.map((v) => ({
              id: v.id,
              versionNumber: v.versionNumber,
              effectiveAt: v.effectiveAt.toISOString(),
              supersededAt: v.supersededAt?.toISOString() ?? null,
              isCurrent: v.id === version.id,
            }))}
          />
          <Watchers people={watchers} />
        </aside>
      </div>
    </div>
  );
}

function PropertiesStrip({
  effectiveAt,
  renewalDue,
  today,
  goalCount,
  domainCount,
  serviceCount,
  supportCount,
}: {
  effectiveAt: Date;
  renewalDue: Date | null;
  today: Date;
  goalCount: number;
  domainCount: number;
  serviceCount: number;
  supportCount: number;
}) {
  const renewalLabel = renewalDue
    ? renewalDue < today
      ? `Was due ${formatAbsolute(renewalDue)}`
      : `Due ${formatAbsolute(renewalDue)}`
    : "—";
  return (
    <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border-hairline bg-bg-surface p-4 sm:grid-cols-4">
      <Property label="Effective" value={formatAbsolute(effectiveAt)} />
      <Property
        label="Renewal"
        value={renewalLabel}
        emphasis={renewalDue && renewalDue < today ? "overdue" : undefined}
      />
      <Property
        label="Goals"
        value={`${goalCount} · ${domainCount} domain${domainCount === 1 ? "" : "s"}`}
      />
      <Property
        label="Services / supports"
        value={`${serviceCount} / ${supportCount}`}
      />
    </dl>
  );
}

function Property({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: "overdue";
}) {
  return (
    <div>
      <dt className="text-label uppercase tracking-wide text-fg-subtle">
        {label}
      </dt>
      <dd
        className={
          emphasis === "overdue"
            ? "font-numeric text-body font-medium text-status-overdue-fg"
            : "font-numeric text-body text-fg-default"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function VersionChain({
  chain,
  currentId,
}: {
  chain: Array<{
    id: string;
    versionNumber: number;
    effectiveAt: string;
    supersededAt: string | null;
    isCurrent: boolean;
  }>;
  currentId: string;
}) {
  return (
    <section
      aria-label="Version history"
      className="rounded-md border border-border-hairline bg-bg-surface"
    >
      <h3 className="border-b border-border-hairline px-3 py-2 text-label uppercase tracking-wide text-fg-subtle">
        Version history
      </h3>
      <ol className="divide-y divide-border-hairline">
        {chain.map((v) => (
          <li key={v.id} className="flex items-baseline gap-2 px-3 py-2">
            <span
              className={
                v.id === currentId
                  ? "text-label font-medium text-fg-default"
                  : "text-label text-fg-muted"
              }
            >
              v{v.versionNumber}
              {v.id === currentId ? " · current" : ""}
            </span>
            <span className="font-numeric text-label text-fg-subtle">
              {formatAbsolute(v.effectiveAt)}
            </span>
            {v.supersededAt ? (
              <span className="ml-auto text-label text-fg-subtle">
                superseded
              </span>
            ) : null}
            {v.id !== currentId ? (
              <Link
                href={`/ieps/${v.id}`}
                className="ml-auto text-label text-status-info-fg hover:underline"
              >
                Open →
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Watchers({
  people,
}: {
  people: Array<{ id: string; displayName: string }>;
}) {
  return (
    <section
      aria-label="Watchers"
      className="rounded-md border border-border-hairline bg-bg-surface"
    >
      <h3 className="border-b border-border-hairline px-3 py-2 text-label uppercase tracking-wide text-fg-subtle">
        Must be informed
      </h3>
      {people.length === 0 ? (
        <p className="px-3 py-3 text-label text-fg-muted">
          No watchers on this version.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {people.map((p) => (
            <li
              key={p.id}
              className="px-3 py-2 text-label text-fg-default"
            >
              {p.displayName}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatAbsolute(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Mathematics",
  written_expression: "Written expression",
  speech_language: "Speech & language",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
  functional: "Functional",
  transition: "Transition",
};

function prettyDomain(d: string): string {
  return (
    DOMAIN_LABEL[d] ??
    d.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

const SERVICE_LABEL: Record<string, string> = {
  speech_therapy: "Speech therapy",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  counseling: "Counseling",
  resource: "Resource room",
  inclusion_support: "Inclusion support",
  transportation: "Transportation",
};

function prettyService(s: string): string {
  return (
    SERVICE_LABEL[s] ??
    s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

const GOAL_FIELD_LABEL: Record<GoalField, string> = {
  timeframe: "Timeframe",
  conditions: "Conditions",
  behavior: "Behavior",
  criterion: "Criterion",
  baseline: "Baseline",
  target: "Target",
  measurementMethod: "Measurement method",
};

function FinalizeBar({
  isDraft,
  versionId,
  ok,
  goalsTotal,
  goalsPassing,
  failingGoalCount,
  unlinkedCount,
  servicesTotal,
}: {
  isDraft: boolean;
  versionId: string;
  ok: boolean;
  goalsTotal: number;
  goalsPassing: number;
  failingGoalCount: number;
  unlinkedCount: number;
  servicesTotal: number;
}) {
  const linkageOk = unlinkedCount === 0;
  const items = [
    {
      label: `Goal structure (${goalsPassing}/${goalsTotal} goals · OBL-011)`,
      ok: failingGoalCount === 0,
    },
    {
      label: linkageOk
        ? `Service ↔ goal-domain linkage (${servicesTotal}/${servicesTotal} · OBL-033)`
        : `Service ↔ goal-domain linkage (${unlinkedCount} unlinked · OBL-033)`,
      ok: linkageOk,
    },
  ];
  const passing = items.filter((i) => i.ok).length;
  const disabledReason = !ok
    ? failingGoalCount > 0 && !linkageOk
      ? `${failingGoalCount} goal${failingGoalCount === 1 ? "" : "s"} missing required structure · ${unlinkedCount} service line${unlinkedCount === 1 ? "" : "s"} unlinked`
      : failingGoalCount > 0
        ? `${failingGoalCount} goal${failingGoalCount === 1 ? "" : "s"} missing required structure`
        : `${unlinkedCount} service line${unlinkedCount === 1 ? "" : "s"} not linked to a goal domain`
    : null;
  return (
    <section
      aria-label="Finalize checks"
      className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
    >
      <ChecksPanel total={items.length} passing={passing} items={items} />
      {isDraft ? (
        <FinalizeIepVersionButton
          versionId={versionId}
          disabled={!ok}
          disabledReason={disabledReason}
        />
      ) : null}
    </section>
  );
}
