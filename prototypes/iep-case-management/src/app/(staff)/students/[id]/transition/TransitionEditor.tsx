"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type {
  TransitionChecklistItem,
  TransitionConsiderationState,
} from "@/lib/transition/checklist";

interface GoalChoice {
  id: string;
  label: string;
}

export function TransitionEditor({
  iepVersionId,
  studentId,
  canEdit,
  showFederal,
  initial,
  texasItems,
  federalItems,
  goalChoices,
}: {
  iepVersionId: string;
  studentId: string;
  canEdit: boolean;
  showFederal: boolean;
  initial: TransitionConsiderationState | null;
  texasItems: TransitionChecklistItem[];
  federalItems: TransitionChecklistItem[];
  goalChoices: GoalChoice[];
}) {
  void studentId; // reserved for future student-specific cross-links
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [texas, setTexas] = useState<
    Record<string, { considered: boolean; rationale: string }>
  >(() => {
    const out: Record<string, { considered: boolean; rationale: string }> = {};
    for (const item of texasItems) {
      const v = initial?.texasIssues?.[item.key as keyof TransitionConsiderationState["texasIssues"]];
      out[item.key] = {
        considered: v?.considered ?? false,
        rationale: v?.rationale ?? "",
      };
    }
    return out;
  });
  const [federal, setFederal] = useState<
    Record<
      string,
      { addressed: boolean; goalRefs: string[]; measurableGoal: string }
    >
  >(() => {
    const out: Record<
      string,
      { addressed: boolean; goalRefs: string[]; measurableGoal: string }
    > = {};
    for (const item of federalItems) {
      const v = initial?.federalDomains?.[item.key as keyof TransitionConsiderationState["federalDomains"]];
      out[item.key] = {
        addressed: v?.addressed ?? false,
        goalRefs: v?.goalRefs ?? [],
        measurableGoal: v?.measurableGoal ?? "",
      };
    }
    return out;
  });

  function submit() {
    setError(null);
    startTransition(async () => {
      const payload = {
        texasIssues: Object.fromEntries(
          Object.entries(texas).map(([k, v]) => [
            k,
            { considered: v.considered, rationale: v.rationale || undefined },
          ]),
        ),
        federalDomains: showFederal
          ? Object.fromEntries(
              Object.entries(federal).map(([k, v]) => [
                k,
                {
                  addressed: v.addressed,
                  goalRefs: v.goalRefs,
                  measurableGoal: v.measurableGoal || undefined,
                },
              ]),
            )
          : {},
      };
      const res = await fetch(`/api/ieps/${iepVersionId}/transition`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `Couldn't save (HTTP ${res.status})`);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <div>
          <h2 className="text-title font-heading text-fg-default">
            Texas 10-issue transition consideration
          </h2>
          <p className="text-label text-fg-muted">
            TEC §29.011 / 19 TAC §89.1055(g). ARD committee must consider
            each issue and document its consideration.
          </p>
        </div>
        <ul className="space-y-3">
          {texasItems.map((item) => {
            const state = texas[item.key];
            return (
              <li
                key={item.key}
                className="space-y-1.5 rounded-md border border-border-hairline bg-bg-surface-sunk p-3"
              >
                <label className="flex items-start gap-2 text-body text-fg-default">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={state.considered}
                    disabled={!canEdit}
                    onChange={(e) =>
                      setTexas((prev) => ({
                        ...prev,
                        [item.key]: { ...prev[item.key], considered: e.target.checked },
                      }))
                    }
                  />
                  <span className="flex-1">
                    <span className="block font-medium">{item.label}</span>
                    <span className="block text-label text-fg-muted">
                      {item.description}
                    </span>
                    <span className="block text-label text-fg-subtle">
                      {item.citation}
                    </span>
                  </span>
                </label>
                {state.considered ? (
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={state.rationale}
                    onChange={(e) =>
                      setTexas((prev) => ({
                        ...prev,
                        [item.key]: { ...prev[item.key], rationale: e.target.value },
                      }))
                    }
                    placeholder="How was this considered? (optional but recommended)"
                    className="ml-6 w-[calc(100%-1.5rem)] rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-label text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {showFederal ? (
        <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
          <div>
            <h2 className="text-title font-heading text-fg-default">
              Federal postsecondary goals (§300.320(b))
            </h2>
            <p className="text-label text-fg-muted">
              Measurable postsecondary goals in education/training, employment,
              and (where appropriate) independent living, plus the transition
              services + course of study tying back to them.
            </p>
          </div>
          <ul className="space-y-3">
            {federalItems.map((item) => {
              const state = federal[item.key];
              return (
                <li
                  key={item.key}
                  className="space-y-1.5 rounded-md border border-border-hairline bg-bg-surface-sunk p-3"
                >
                  <label className="flex items-start gap-2 text-body text-fg-default">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={state.addressed}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setFederal((prev) => ({
                          ...prev,
                          [item.key]: { ...prev[item.key], addressed: e.target.checked },
                        }))
                      }
                    />
                    <span className="flex-1">
                      <span className="block font-medium">{item.label}</span>
                      <span className="block text-label text-fg-muted">
                        {item.description}
                      </span>
                      <span className="block text-label text-fg-subtle">
                        {item.citation}
                      </span>
                    </span>
                  </label>
                  {state.addressed ? (
                    <div className="ml-6 space-y-2">
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        value={state.measurableGoal}
                        onChange={(e) =>
                          setFederal((prev) => ({
                            ...prev,
                            [item.key]: {
                              ...prev[item.key],
                              measurableGoal: e.target.value,
                            },
                          }))
                        }
                        placeholder="Measurable postsecondary goal text"
                        className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-label text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
                      />
                      {goalChoices.length > 0 ? (
                        <fieldset>
                          <legend className="text-label text-fg-muted">
                            Linked annual goals (optional)
                          </legend>
                          <div className="mt-1 space-y-1">
                            {goalChoices.map((g) => {
                              const checked = state.goalRefs.includes(g.id);
                              return (
                                <label
                                  key={g.id}
                                  className="flex items-start gap-2 text-label text-fg-default"
                                >
                                  <input
                                    type="checkbox"
                                    className="mt-1"
                                    checked={checked}
                                    disabled={!canEdit}
                                    onChange={(e) =>
                                      setFederal((prev) => ({
                                        ...prev,
                                        [item.key]: {
                                          ...prev[item.key],
                                          goalRefs: e.target.checked
                                            ? [...prev[item.key].goalRefs, g.id]
                                            : prev[item.key].goalRefs.filter(
                                                (x) => x !== g.id,
                                              ),
                                        },
                                      }))
                                    }
                                  />
                                  <span className="flex-1">{g.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="sticky bottom-0 flex items-center justify-between rounded-t-lg border border-border-hairline bg-bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="text-label text-fg-muted">
          {canEdit
            ? "Saving replaces the prior consideration record on this IEP."
            : "Read-only — only the case manager and administrators can record consideration."}
          {error ? (
            <span className="ml-2 text-status-overdue-fg">{error}</span>
          ) : null}
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className={cn(
              "rounded-md px-4 py-2 text-body font-medium transition-colors",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-fg-default text-bg-canvas hover:opacity-90",
            )}
          >
            {pending ? "Saving…" : "Save consideration"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
