"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { getWidget, type TemplateItem } from "@iep/widgets/registry";
import { submitResultAction } from "@/lib/actions";

type Props = {
  goal: {
    id: string;
    name: string;
    criterionType: string;
    criterionTarget: number;
  };
  student: { id: string; firstName: string; lastName: string };
  template: { id: string; name: string; items: TemplateItem[] };
};

export function RunClient({ goal, student, template }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const { studentId } = await submitResultAction({
        goalId: goal.id,
        values,
      });
      router.push(`/students/${studentId}/goals/${goal.id}`);
    } catch (e) {
      setError(String(e));
      setSubmitting(false);
    }
  }

  return (
    <div>
      <header
        className="flex items-center gap-3 border-b px-5 py-3 md:px-8"
        style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
      >
        <Link
          href={`/students/${student.id}/goals/${goal.id}`}
          className="inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <ArrowLeft size={12} /> Back to goal
        </Link>
        <div
          className="ml-2 h-5 w-px"
          style={{ background: "var(--shell-hairline)" }}
        />
        <div className="min-w-0 flex-1">
          <h1
            className="truncate text-base font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {goal.name}
          </h1>
          <div
            className="text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {student.lastName}, {student.firstName} · target{" "}
            <span className="font-mono">
              {formatCriterion(goal.criterionType, goal.criterionTarget)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={submitting || template.items.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{
            background: "var(--shell-accent)",
            opacity: submitting || template.items.length === 0 ? 0.5 : 1,
          }}
        >
          <Check size={13} strokeWidth={2} />
          {submitting ? "Saving…" : "Save result"}
        </button>
      </header>

      <div className="mx-auto max-w-2xl px-5 py-6 md:px-0 md:py-8 space-y-6">
        {template.items.length === 0 ? (
          <div
            className="rounded-lg border bg-white px-5 py-12 text-center text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            This template has no widgets yet. Add some in the builder.
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {template.items.map((item) => {
              const w = getWidget(item.kind);
              if (!w) {
                return (
                  <li
                    key={item.instanceId}
                    className="rounded-lg border bg-white px-4 py-3 text-sm"
                    style={{
                      borderColor: "var(--shell-hairline)",
                      color: "var(--shell-muted)",
                    }}
                  >
                    Unknown widget kind: {item.kind}
                  </li>
                );
              }
              return (
                <li
                  key={item.instanceId}
                  className="rounded-lg border bg-white p-4"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                  <w.Run
                    config={item.config}
                    value={values[item.instanceId]}
                    onChange={(v: unknown) =>
                      setValues((prev) => ({ ...prev, [item.instanceId]: v }))
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
        {error ? (
          <p className="text-sm" style={{ color: "#8a342a" }}>
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function formatCriterion(type: string, target: number): string {
  switch (type) {
    case "percent":
      return `${Math.round(target * 100)}%`;
    case "count":
      return `${target}`;
    case "minutes":
      return `${target} min`;
    case "rate":
      return `${target}/min`;
    case "steps_independent":
      return `${target} steps I`;
    default:
      return String(target);
  }
}
