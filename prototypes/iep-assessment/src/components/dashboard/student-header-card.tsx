"use client";

// Editable header card for the student detail page. Eligibility (Texas-14)
// + EB toggle + grade + DOB are inline-editable; PATCH /api/students/[id]
// persists, then we refresh the route.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  EligibilityPicker,
  type EligibilityValue,
} from "@/components/dashboard/eligibility-picker";
import { GradePicker } from "@/components/dashboard/grade-picker";

type StudentForCard = {
  id: string;
  legalName: string;
  preferredName: string | null;
  dob: string | null;
  gradeLevel: string | null;
  eligibilityCategories: EligibilityValue[];
  isEmergentBilingual: boolean;
};

export function StudentHeaderCard({ student }: { student: StudentForCard }) {
  const router = useRouter();
  const [draft, setDraft] = React.useState(student);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const eligibilityChanged =
    draft.eligibilityCategories.length !== student.eligibilityCategories.length ||
    draft.eligibilityCategories.some(
      (v, i) => v !== student.eligibilityCategories[i],
    );
  const dirty =
    draft.legalName !== student.legalName ||
    draft.preferredName !== student.preferredName ||
    draft.dob !== student.dob ||
    draft.gradeLevel !== student.gradeLevel ||
    eligibilityChanged ||
    draft.isEmergentBilingual !== student.isEmergentBilingual;

  async function onSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          legalName: draft.legalName,
          preferredName: draft.preferredName || null,
          dob: draft.dob || null,
          gradeLevel: draft.gradeLevel || null,
          eligibilityCategories: draft.eligibilityCategories,
          isEmergentBilingual: draft.isEmergentBilingual,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error ?? `HTTP ${res.status}`);
        return;
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {draft.preferredName || draft.legalName}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Legal name" htmlFor="legal-name">
            <Input
              id="legal-name"
              value={draft.legalName}
              onChange={(e) =>
                setDraft((d) => ({ ...d, legalName: e.target.value }))
              }
            />
          </Field>
          <Field label="Preferred name" htmlFor="preferred-name">
            <Input
              id="preferred-name"
              value={draft.preferredName ?? ""}
              onChange={(e) =>
                setDraft((d) => ({ ...d, preferredName: e.target.value }))
              }
              placeholder="(unset)"
            />
          </Field>
          <Field label="Grade" htmlFor="grade-level">
            <GradePicker
              id="grade-level"
              value={draft.gradeLevel}
              onChange={(v) => setDraft((d) => ({ ...d, gradeLevel: v }))}
            />
          </Field>
          <Field label="Date of birth" htmlFor="dob">
            <Input
              id="dob"
              type="date"
              value={draft.dob ?? ""}
              onChange={(e) =>
                setDraft((d) => ({ ...d, dob: e.target.value }))
              }
            />
          </Field>
          <Field
            label="Eligibility (Texas)"
            htmlFor="eligibility"
            className="sm:col-span-2 lg:col-span-3"
          >
            <EligibilityPicker
              value={draft.eligibilityCategories}
              onChange={(v) =>
                setDraft((d) => ({ ...d, eligibilityCategories: v }))
              }
            />
          </Field>
          <Field label="Emergent bilingual" htmlFor="eb">
            <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <input
                id="eb"
                type="checkbox"
                checked={draft.isEmergentBilingual}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    isEmergentBilingual: e.target.checked,
                  }))
                }
              />
              <span>EB (Texas vocabulary; replaces &quot;English learner&quot;)</span>
            </label>
          </Field>
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          {error ? (
            <span className="text-xs text-destructive">{error}</span>
          ) : null}
          <Button onClick={onSave} disabled={!dirty || saving}>
            <Save className="size-4" />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
