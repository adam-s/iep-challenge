"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChecksPanel,
  PrCreationShell,
} from "@/components/primitives";
import { Button } from "@/components/ui/button";
import {
  AUTISM_STRATEGIES,
  AUTISM_STRATEGY_LABEL,
  missingNotIncludedRationales,
  unconsideredStrategies,
  type AutismStrategy,
  type AutismSupplement,
} from "@/lib/supplements/autism";

type RowState = {
  considered: boolean;
  included: boolean;
  rationaleIfNotIncluded: string;
};

function seed(
  existing: AutismSupplement | null,
): Record<AutismStrategy, RowState> {
  const init = Object.fromEntries(
    AUTISM_STRATEGIES.map((s) => [
      s,
      { considered: false, included: false, rationaleIfNotIncluded: "" },
    ]),
  ) as Record<AutismStrategy, RowState>;
  if (!existing) return init;
  for (const s of AUTISM_STRATEGIES) {
    const e = existing.strategies[s];
    if (!e) continue;
    init[s] = {
      considered: !!e.considered,
      included: !!e.included,
      rationaleIfNotIncluded: e.rationaleIfNotIncluded ?? "",
    };
  }
  return init;
}

export function AutismSupplementEditor({
  iepVersionId,
  studentId,
  studentName,
  existing,
}: {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  existing: AutismSupplement | null;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Record<AutismStrategy, RowState>>(
    seed(existing),
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const validation = useMemo(() => {
    const synthetic: AutismSupplement = {
      strategies: Object.fromEntries(
        AUTISM_STRATEGIES.map((s) => [
          s,
          {
            considered: rows[s].considered,
            included: rows[s].included,
            rationaleIfNotIncluded: rows[s].rationaleIfNotIncluded,
          },
        ]),
      ) as AutismSupplement["strategies"],
      recordedAt: "",
    };
    const unc = unconsideredStrategies(synthetic);
    const missingRat = missingNotIncludedRationales(synthetic);
    return {
      unconsidered: unc,
      missingRationales: missingRat,
      allConsidered: unc.length === 0,
      allRationalesPresent: missingRat.length === 0,
    };
  }, [rows]);

  const checks = [
    {
      label: `All 11 strategies considered (${AUTISM_STRATEGIES.length - validation.unconsidered.length}/${AUTISM_STRATEGIES.length})`,
      ok: validation.allConsidered,
    },
    {
      label: "Rationale recorded for every not-included strategy (§89.1055(h))",
      ok: validation.allRationalesPresent,
    },
  ];
  const passing = checks.filter((c) => c.ok).length;

  const submitDisabled =
    pending || !validation.allConsidered || !validation.allRationalesPresent;

  function submit() {
    setError(null);
    startTransition(async () => {
      const strategies: AutismSupplement["strategies"] = Object.fromEntries(
        AUTISM_STRATEGIES.map((s) => [
          s,
          {
            considered: rows[s].considered,
            included: rows[s].included,
            rationaleIfNotIncluded:
              rows[s].rationaleIfNotIncluded.trim() || undefined,
          },
        ]),
      ) as AutismSupplement["strategies"];
      const res = await fetch(`/api/ieps/${iepVersionId}/supplement`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "autism",
          studentId,
          strategies,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to save");
        return;
      }
      router.push(`/ieps/${iepVersionId}`);
      router.refresh();
    });
  }

  return (
    <PrCreationShell
      title={`Autism supplement — ${studentName}`}
      subtitle="19 TAC §89.1055(g) — consider each of 11 strategies. Inclusion is discretionary; consideration is mandatory. §89.1055(h) — for any strategy NOT included, the IEP must state the basis."
      sidebar={
        <>
          <ChecksPanel
            total={checks.length}
            passing={passing}
            items={checks}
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
              {passing}/{checks.length}
            </span>{" "}
            checks passing
          </span>
          <Button onClick={submit} disabled={submitDisabled}>
            {pending ? "Saving…" : existing ? "Update supplement" : "Save supplement"}
          </Button>
        </div>
      }
    >
      <section className="space-y-3">
        {AUTISM_STRATEGIES.map((s, i) => {
          const row = rows[s];
          const needsRationale = row.considered && !row.included;
          return (
            <div
              key={s}
              className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-body font-medium text-fg-default">
                  {i + 1}. {AUTISM_STRATEGY_LABEL[s]}
                </p>
              </div>
              <div className="flex flex-wrap gap-4 text-label">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.considered}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [s]: {
                          ...prev[s],
                          considered: e.target.checked,
                          // Un-considering also un-includes.
                          included: e.target.checked ? prev[s].included : false,
                        },
                      }))
                    }
                  />
                  Considered
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.included}
                    disabled={!row.considered}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [s]: { ...prev[s], included: e.target.checked },
                      }))
                    }
                  />
                  Included in IEP
                </label>
              </div>
              {needsRationale ? (
                <textarea
                  value={row.rationaleIfNotIncluded}
                  onChange={(e) =>
                    setRows((prev) => ({
                      ...prev,
                      [s]: {
                        ...prev[s],
                        rationaleIfNotIncluded: e.target.value,
                      },
                    }))
                  }
                  placeholder="Basis for NOT including this strategy (required by §89.1055(h))"
                  rows={2}
                  maxLength={2000}
                  className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
                />
              ) : null}
            </div>
          );
        })}
      </section>
    </PrCreationShell>
  );
}
