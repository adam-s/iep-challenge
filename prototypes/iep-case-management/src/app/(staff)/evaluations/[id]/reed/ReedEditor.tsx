"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChecksPanel,
  PrCreationShell,
} from "@/components/primitives";
import { Button } from "@/components/ui/button";
import {
  REED_AREAS,
  REED_DECISIONS,
  type ReedArea,
  type ReedDecision,
  type ReedAreasMetadata,
} from "@/lib/notices/reed-areas";

const AREA_LABEL: Record<ReedArea, string> = {
  cognitive: "Cognitive",
  academic: "Academic achievement",
  behavioral: "Behavioral / social-emotional",
  motor: "Motor",
  communication: "Communication",
  health: "Health / medical",
  vocational: "Vocational / transition",
};
const DECISION_LABEL: Record<ReedDecision, string> = {
  no_additional_data_needed: "No additional data needed",
  additional_assessment_needed: "Additional assessment needed",
  existing_data_sufficient_with_team_input:
    "Existing data sufficient (team input)",
};

type AreaState = { decision: ReedDecision | ""; rationale: string };
type AttendeeRow = { displayName: string; role: string };

function blankAreas(): Record<ReedArea, AreaState> {
  return Object.fromEntries(
    REED_AREAS.map((a) => [a, { decision: "" as const, rationale: "" }]),
  ) as Record<ReedArea, AreaState>;
}

function seedFromMetadata(
  metadata: Record<string, unknown> | null,
): Record<ReedArea, AreaState> {
  const blank = blankAreas();
  const areas = (metadata as { evaluationAreas?: ReedAreasMetadata } | null)
    ?.evaluationAreas;
  if (!areas) return blank;
  for (const a of REED_AREAS) {
    const entry = areas[a];
    if (entry) {
      blank[a] = {
        decision: entry.decision,
        rationale: entry.rationale ?? "",
      };
    }
  }
  return blank;
}

export function ReedEditor({
  evaluationId,
  studentId,
  studentName,
  existing,
}: {
  evaluationId: string;
  studentId: string;
  studentName: string;
  existing: {
    conductedAt: string | null;
    attendees: Array<{ personId?: string; displayName?: string; role?: string }>;
    additionalAssessmentsNeeded: boolean;
    rationale: string | null;
    parentInformedAt: string | null;
    metadata: Record<string, unknown>;
  } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [conductedAt, setConductedAt] = useState(
    existing?.conductedAt ?? todayIso,
  );
  const [parentInformedAt, setParentInformedAt] = useState(
    existing?.parentInformedAt ?? "",
  );
  const [rationale, setRationale] = useState(existing?.rationale ?? "");
  const [attendees, setAttendees] = useState<AttendeeRow[]>(
    existing && existing.attendees.length > 0
      ? existing.attendees.map((a) => ({
          displayName: a.displayName ?? "",
          role: a.role ?? "",
        }))
      : [{ displayName: "", role: "" }],
  );
  const [areas, setAreas] = useState<Record<ReedArea, AreaState>>(
    seedFromMetadata(existing?.metadata ?? null),
  );

  const checks = useMemo(() => {
    const items = [
      ...REED_AREAS.map((a) => ({
        label: `${AREA_LABEL[a]} reviewed`,
        ok: !!areas[a].decision,
      })),
      {
        label: "Attendees recorded",
        ok: attendees.some((r) => r.displayName.trim().length > 0),
      },
      {
        label: "Parent informed of right to request",
        ok: !!parentInformedAt,
      },
    ];
    const passing = items.filter((i) => i.ok).length;
    return { items, total: items.length, passing };
  }, [areas, attendees, parentInformedAt]);

  const submitDisabled =
    pending || checks.passing < checks.total || !conductedAt;

  function submit() {
    setError(null);
    startTransition(async () => {
      const payload = {
        evaluationId,
        studentId,
        conductedAt,
        parentInformedAt: parentInformedAt || undefined,
        rationale: rationale.trim() || undefined,
        attendees: attendees
          .filter((a) => a.displayName.trim().length > 0)
          .map((a) => ({
            displayName: a.displayName.trim(),
            role: a.role.trim() || undefined,
          })),
        evaluationAreas: Object.fromEntries(
          REED_AREAS.map((a) => [
            a,
            {
              decision: areas[a].decision,
              rationale: areas[a].rationale.trim() || undefined,
            },
          ]),
        ),
      };
      const res = await fetch(`/api/evaluations/${evaluationId}/reed`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to save REED");
        return;
      }
      router.push(`/evaluations/${evaluationId}`);
      router.refresh();
    });
  }

  return (
    <PrCreationShell
      title={`REED for ${studentName}`}
      subtitle="34 CFR §300.305 — review existing data across each evaluation area before deciding whether additional assessments are needed."
      sidebar={
        <>
          <ChecksPanel
            total={checks.total}
            passing={checks.passing}
            items={checks.items}
          />
          {error ? (
            <p className="text-label text-status-overdue-fg">{error}</p>
          ) : null}
        </>
      }
      statusBox={
        <div className="flex items-baseline justify-between">
          <span className="text-label text-fg-muted">
            <span className="font-numeric text-fg-default">
              {checks.passing}/{checks.total}
            </span>{" "}
            checks passing
          </span>
          <Button onClick={submit} disabled={submitDisabled}>
            {pending ? "Saving…" : existing ? "Update REED" : "Capture REED"}
          </Button>
        </div>
      }
    >
      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Meeting details
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Conducted on"
            input={
              <input
                type="date"
                value={conductedAt}
                onChange={(e) => setConductedAt(e.target.value)}
                className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
              />
            }
          />
          <Field
            label="Parent informed of right to request"
            input={
              <input
                type="date"
                value={parentInformedAt}
                onChange={(e) => setParentInformedAt(e.target.value)}
                className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
              />
            }
          />
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Attendees
        </h2>
        {attendees.map((row, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <input
              value={row.displayName}
              onChange={(e) =>
                setAttendees((prev) => {
                  const next = [...prev];
                  next[i] = { ...next[i], displayName: e.target.value };
                  return next;
                })
              }
              placeholder="Name"
              className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
            <input
              value={row.role}
              onChange={(e) =>
                setAttendees((prev) => {
                  const next = [...prev];
                  next[i] = { ...next[i], role: e.target.value };
                  return next;
                })
              }
              placeholder="Role (parent, evaluator, CM, …)"
              className="rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setAttendees((prev) => prev.filter((_, idx) => idx !== i))
              }
              disabled={attendees.length === 1}
              aria-label="Remove attendee"
            >
              ✕
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            setAttendees((prev) => [...prev, { displayName: "", role: "" }])
          }
        >
          + Add attendee
        </Button>
      </section>

      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          §300.305 evaluation areas
        </h2>
        <p className="text-label text-fg-muted">
          For each area, the team decides whether existing data is enough or
          a new assessment is needed.
        </p>
        {REED_AREAS.map((a) => (
          <div
            key={a}
            className="space-y-2 rounded-md border border-border-hairline bg-bg-default p-3"
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-body font-medium text-fg-default">
                {AREA_LABEL[a]}
              </p>
              <select
                value={areas[a].decision}
                onChange={(e) =>
                  setAreas((prev) => ({
                    ...prev,
                    [a]: {
                      ...prev[a],
                      decision: e.target.value as ReedDecision | "",
                    },
                  }))
                }
                className="rounded-md border border-border-hairline bg-bg-surface p-2 text-label"
              >
                <option value="">— pick a decision —</option>
                {REED_DECISIONS.map((d) => (
                  <option key={d} value={d}>
                    {DECISION_LABEL[d]}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={areas[a].rationale}
              onChange={(e) =>
                setAreas((prev) => ({
                  ...prev,
                  [a]: { ...prev[a], rationale: e.target.value },
                }))
              }
              placeholder="Rationale (optional)"
              rows={2}
              maxLength={2000}
              className="w-full rounded-md border border-border-hairline bg-bg-surface p-2 text-label"
            />
          </div>
        ))}
      </section>

      <section className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Overall rationale
        </h2>
        <textarea
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          placeholder="Optional summary of the team's REED conclusion."
          rows={4}
          maxLength={4000}
          className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
        />
      </section>
    </PrCreationShell>
  );
}

function Field({
  label,
  input,
}: {
  label: string;
  input: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-label uppercase tracking-wide text-fg-subtle">
        {label}
      </span>
      {input}
    </label>
  );
}
