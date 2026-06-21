"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChecksPanel,
  PrCreationShell,
} from "@/components/primitives";
import { Button } from "@/components/ui/button";
import {
  VI_ECC_AREAS,
  VI_ECC_AREA_LABEL,
  VI_EVALUATIONS,
  VI_EVALUATION_LABEL,
  validateViSupplement,
  type ViEccArea,
  type ViEvaluation,
  type ViSupplement,
} from "@/lib/supplements/vi";

function seedEval(
  e: ViSupplement | null,
): Record<ViEvaluation, boolean> {
  return Object.fromEntries(
    VI_EVALUATIONS.map((v) => [v, e?.evaluationsCompleted?.[v] ?? false]),
  ) as Record<ViEvaluation, boolean>;
}

function seedEcc(e: ViSupplement | null): Record<ViEccArea, boolean> {
  return Object.fromEntries(
    VI_ECC_AREAS.map((a) => [a, e?.eccAreasAddressed?.[a] ?? false]),
  ) as Record<ViEccArea, boolean>;
}

export function ViSupplementEditor({
  iepVersionId,
  studentId,
  studentName,
  existing,
}: {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  existing: ViSupplement | null;
}) {
  const router = useRouter();
  const [evaluationsCompleted, setEvaluationsCompleted] = useState(
    seedEval(existing),
  );
  const [eccAreasAddressed, setEccAreasAddressed] = useState(
    seedEcc(existing),
  );
  const [brailleStatus, setBrailleStatus] = useState<
    "required" | "exempted_by_ard"
  >(existing?.brailleStatus ?? "required");
  const [brailleRationale, setBrailleRationale] = useState(
    existing?.brailleExemptionRationale ?? "",
  );
  const [brailleEvidence, setBrailleEvidence] = useState(
    existing?.brailleExemptionEvidenceRef ?? "",
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const validation = useMemo(
    () =>
      validateViSupplement({
        evaluationsCompleted,
        eccAreasAddressed,
        brailleStatus,
        brailleExemptionRationale: brailleRationale,
        brailleExemptionEvidenceRef: brailleEvidence,
        recordedAt: "",
      }),
    [
      evaluationsCompleted,
      eccAreasAddressed,
      brailleStatus,
      brailleRationale,
      brailleEvidence,
    ],
  );

  const checks = [
    {
      label: `Four required evaluations recorded (${VI_EVALUATIONS.length - validation.missingEvaluations.length}/${VI_EVALUATIONS.length})`,
      ok: validation.missingEvaluations.length === 0,
    },
    {
      label: `Expanded Core Curriculum areas addressed (${VI_ECC_AREAS.length - validation.missingEccAreas.length}/${VI_ECC_AREAS.length})`,
      ok: validation.missingEccAreas.length === 0,
    },
    {
      label:
        brailleStatus === "required"
          ? "Braille instruction status set"
          : "Braille exemption: rationale + literacy-media evidence",
      ok:
        brailleStatus === "required" ||
        !validation.brailleExemptionIncomplete,
    },
  ];
  const passing = checks.filter((c) => c.ok).length;

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ieps/${iepVersionId}/supplement`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "vi",
          studentId,
          evaluationsCompleted,
          brailleStatus,
          brailleExemptionRationale: brailleRationale.trim() || undefined,
          brailleExemptionEvidenceRef: brailleEvidence.trim() || undefined,
          eccAreasAddressed,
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
      title={`VI supplement — ${studentName}`}
      subtitle="TEC §30.002(f), 19 TAC §89.1055(d). Braille is presumed required; the IEP must include it unless the ARD documents a literacy-media-evaluation-grounded exception."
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
          <Button
            onClick={submit}
            disabled={pending || passing < checks.length}
          >
            {pending ? "Saving…" : existing ? "Update supplement" : "Save supplement"}
          </Button>
        </div>
      }
    >
      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Four required evaluations
        </h2>
        <ul className="space-y-2">
          {VI_EVALUATIONS.map((e) => (
            <li key={e}>
              <label className="flex items-baseline gap-2 text-label text-fg-default">
                <input
                  type="checkbox"
                  checked={evaluationsCompleted[e]}
                  onChange={(ev) =>
                    setEvaluationsCompleted((prev) => ({
                      ...prev,
                      [e]: ev.target.checked,
                    }))
                  }
                />
                {VI_EVALUATION_LABEL[e]}
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Braille instruction
        </h2>
        <div className="flex flex-col gap-2 text-label">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="braille-status"
              checked={brailleStatus === "required"}
              onChange={() => setBrailleStatus("required")}
            />
            Braille instruction will be provided (default — TEC §30.002(f))
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="braille-status"
              checked={brailleStatus === "exempted_by_ard"}
              onChange={() => setBrailleStatus("exempted_by_ard")}
            />
            ARD-documented exemption (literacy-media evaluation required)
          </label>
        </div>
        {brailleStatus === "exempted_by_ard" ? (
          <div className="space-y-2">
            <textarea
              value={brailleRationale}
              onChange={(e) => setBrailleRationale(e.target.value)}
              placeholder="ARD basis for the exemption (must reference literacy-media evaluation)"
              rows={3}
              maxLength={2000}
              className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
            <input
              value={brailleEvidence}
              onChange={(e) => setBrailleEvidence(e.target.value)}
              placeholder="Literacy-media evaluation reference / doc ID"
              className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label"
            />
          </div>
        ) : null}
      </section>

      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Expanded Core Curriculum (9 areas)
        </h2>
        <ul className="space-y-2">
          {VI_ECC_AREAS.map((a) => (
            <li key={a}>
              <label className="flex items-baseline gap-2 text-label text-fg-default">
                <input
                  type="checkbox"
                  checked={eccAreasAddressed[a]}
                  onChange={(ev) =>
                    setEccAreasAddressed((prev) => ({
                      ...prev,
                      [a]: ev.target.checked,
                    }))
                  }
                />
                {VI_ECC_AREA_LABEL[a]}
              </label>
            </li>
          ))}
        </ul>
      </section>
    </PrCreationShell>
  );
}
