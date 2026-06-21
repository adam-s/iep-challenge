// /students/new — minimal create form. POSTs to /api/students and routes
// to the new student's detail page on success.

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  EligibilityPicker,
  type EligibilityValue,
} from "@/components/dashboard/eligibility-picker";
import { GradePicker } from "@/components/dashboard/grade-picker";

export default function NewStudentPage() {
  const router = useRouter();
  const [legalName, setLegalName] = React.useState("");
  const [preferredName, setPreferredName] = React.useState("");
  const [gradeLevel, setGradeLevel] = React.useState<string | null>(null);
  const [dob, setDob] = React.useState("");
  const [eligibility, setEligibility] = React.useState<EligibilityValue[]>([]);
  const [isEB, setIsEB] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          legalName,
          preferredName: preferredName || undefined,
          gradeLevel: gradeLevel || undefined,
          dob: dob || undefined,
          eligibilityCategories: eligibility.length ? eligibility : undefined,
          isEmergentBilingual: isEB,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error ?? `HTTP ${res.status}`);
        return;
      }
      const j = (await res.json()) as { student: { id: string } };
      router.push(`/students/${j.student.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col gap-5 p-8">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/students" />}
        >
          <ChevronLeft className="size-4" />
          Caseload
        </Button>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>New student</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field label="Legal name" htmlFor="legal-name" required>
              <Input
                id="legal-name"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                required
                autoFocus
              />
            </Field>
            <Field label="Preferred name" htmlFor="preferred-name">
              <Input
                id="preferred-name"
                value={preferredName}
                onChange={(e) => setPreferredName(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Grade" htmlFor="grade">
                <GradePicker
                  id="grade"
                  value={gradeLevel}
                  onChange={setGradeLevel}
                />
              </Field>
              <Field label="Date of birth" htmlFor="dob">
                <Input
                  id="dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Eligibility (Texas)" htmlFor="elig">
              <EligibilityPicker
                value={eligibility}
                onChange={setEligibility}
              />
            </Field>
            <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={isEB}
                onChange={(e) => setIsEB(e.target.checked)}
              />
              <span>Emergent bilingual (EB)</span>
            </label>
            <div className="mt-2 flex items-center justify-end gap-3">
              {error ? (
                <span className="text-xs text-destructive">{error}</span>
              ) : null}
              <Button type="submit" disabled={!legalName.trim() || submitting}>
                {submitting ? "Creating…" : "Create student"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
      >
        {label}
        {required ? <span className="ml-0.5 text-destructive">*</span> : null}
      </label>
      {children}
    </div>
  );
}
