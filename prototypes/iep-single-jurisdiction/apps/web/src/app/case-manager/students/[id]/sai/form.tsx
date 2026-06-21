"use client";

import {
  type SAIAssessment,
  type SAIModality,
  type SAIPlanState,
  SAI_MINIMUM_TOTAL_HOURS,
} from "@iep/domain/sai";
import { SavedIndicator } from "@iep/ui";
import { useActionState, useMemo, useState } from "react";
import { type SaiActionState, upsertSaiPlanAction } from "./actions";

interface AssessmentDescriptor {
  key: SAIAssessment;
  label: string;
  needsGradeLevel: boolean;
}

interface ModalityDescriptor {
  key: SAIModality;
  label: string;
}

interface SaiPlanFormProps {
  iepId: string;
  studentId: string;
  initial: SAIPlanState | null;
  assessments: AssessmentDescriptor[];
  modalities: ModalityDescriptor[];
}

export function SaiPlanForm({
  iepId,
  studentId,
  initial,
  assessments,
  modalities,
}: SaiPlanFormProps) {
  const bound = upsertSaiPlanAction.bind(null, iepId, studentId);
  const [state, formAction, pending] = useActionState<SaiActionState, FormData>(
    bound,
    undefined,
  );

  const [assessment, setAssessment] = useState<SAIAssessment | "">(
    initial?.assessment ?? "",
  );
  const [gradeLevel, setGradeLevel] = useState<string>(
    initial?.gradeLevel !== undefined ? String(initial.gradeLevel) : "",
  );
  const [subjectArea, setSubjectArea] = useState(initial?.subjectArea ?? "");
  const [modality, setModality] = useState<SAIModality | "">(
    initial?.modality ?? "",
  );
  const [totalHoursPlanned, setTotalHoursPlanned] = useState<string>(
    initial?.totalHoursPlanned !== undefined
      ? String(initial.totalHoursPlanned)
      : "",
  );
  const [scheduleSummary, setScheduleSummary] = useState(
    initial?.scheduleSummary ?? "",
  );
  const [instructor, setInstructor] = useState(initial?.instructor ?? "");
  const [instructorTraining, setInstructorTraining] = useState(
    initial?.instructorTraining ?? "",
  );
  const [materials, setMaterials] = useState(initial?.materials ?? "");
  const [parentCopyDeliveredAt, setParentCopyDeliveredAt] = useState<string>(
    initial?.parentCopyDeliveredAt?.slice(0, 10) ?? "",
  );

  const needsGradeLevel = assessments.find((a) => a.key === assessment)?.needsGradeLevel ?? false;

  const payloadJson = useMemo(() => {
    const payload: Partial<SAIPlanState> = {};
    if (assessment) payload.assessment = assessment;
    if (needsGradeLevel && gradeLevel) {
      const n = Number.parseInt(gradeLevel, 10);
      if (!Number.isNaN(n)) payload.gradeLevel = n;
    }
    if (subjectArea.trim()) payload.subjectArea = subjectArea.trim();
    if (modality) payload.modality = modality;
    if (totalHoursPlanned) {
      const n = Number.parseFloat(totalHoursPlanned);
      if (!Number.isNaN(n)) payload.totalHoursPlanned = n;
    }
    if (scheduleSummary.trim()) payload.scheduleSummary = scheduleSummary.trim();
    if (instructor.trim()) payload.instructor = instructor.trim();
    if (instructorTraining.trim()) payload.instructorTraining = instructorTraining.trim();
    if (materials.trim()) payload.materials = materials.trim();
    if (parentCopyDeliveredAt) payload.parentCopyDeliveredAt = parentCopyDeliveredAt;
    return JSON.stringify(payload);
  }, [
    assessment,
    needsGradeLevel,
    gradeLevel,
    subjectArea,
    modality,
    totalHoursPlanned,
    scheduleSummary,
    instructor,
    instructorTraining,
    materials,
    parentCopyDeliveredAt,
  ]);

  return (
    <form action={formAction} className="mt-6 space-y-5">
      <input type="hidden" name="iepId" value={iepId} />
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="payloadJson" value={payloadJson} />

      <Card eyebrow="Trigger" title="Which assessment did the student fail?">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Assessment">
            <select
              name="assessment"
              value={assessment}
              onChange={(e) => setAssessment(e.target.value as SAIAssessment | "")}
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <option value="">— Select —</option>
              {assessments.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
          </Field>
          {needsGradeLevel ? (
            <Field label="Grade level (3–8)">
              <input
                name="gradeLevel"
                type="number"
                min={3}
                max={8}
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
                style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
              />
            </Field>
          ) : (
            <Field label="Course (for EOC)">
              <input
                name="subjectArea"
                type="text"
                value={subjectArea}
                onChange={(e) => setSubjectArea(e.target.value)}
                placeholder="e.g., Algebra I, Biology, English I"
                className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
                style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
              />
            </Field>
          )}
          {needsGradeLevel ? (
            <Field label="Subject area">
              <input
                name="subjectArea"
                type="text"
                value={subjectArea}
                onChange={(e) => setSubjectArea(e.target.value)}
                placeholder="e.g., math, reading"
                className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
                style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
              />
            </Field>
          ) : null}
        </div>
      </Card>

      <Card eyebrow="Delivery" title="How will SAI be delivered?">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Modality">
            <select
              name="modality"
              value={modality}
              onChange={(e) => setModality(e.target.value as SAIModality | "")}
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <option value="">— Select —</option>
              {modalities.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Total hours (≥ ${SAI_MINIMUM_TOTAL_HOURS})`}>
            <input
              name="totalHoursPlanned"
              type="number"
              min={0}
              step={0.5}
              value={totalHoursPlanned}
              onChange={(e) => setTotalHoursPlanned(e.target.value)}
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            />
          </Field>
          <Field label="Parent copy delivered">
            <input
              name="parentCopyDeliveredAt"
              type="date"
              value={parentCopyDeliveredAt}
              onChange={(e) => setParentCopyDeliveredAt(e.target.value)}
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            />
          </Field>
        </div>
        <Field label="Schedule summary (must not displace foundation, enrichment, or recess)">
          <textarea
            name="scheduleSummary"
            rows={3}
            value={scheduleSummary}
            onChange={(e) => setScheduleSummary(e.target.value)}
            placeholder="e.g., Tu/Th 7:30–8:00 AM during 1st-period tutorial; one 30-min session/week through summer."
            className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          />
        </Field>
      </Card>

      <Card eyebrow="Quality" title="Who delivers it and with what?">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Instructor name">
            <input
              name="instructor"
              type="text"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            />
          </Field>
          <Field label="Instructor training / credentials">
            <input
              name="instructorTraining"
              type="text"
              value={instructorTraining}
              onChange={(e) => setInstructorTraining(e.target.value)}
              placeholder="e.g., reading-interventionist training (TEC §28.0211(i))"
              className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            />
          </Field>
        </div>
        <Field label="Supplemental materials">
          <textarea
            name="materials"
            rows={2}
            value={materials}
            onChange={(e) => setMaterials(e.target.value)}
            placeholder="Name the TEKS-aligned supplemental program / curriculum / resources."
            className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          />
        </Field>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save SAI plan"}
        </button>
      </div>
    </form>
  );
}

function Card({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        {eyebrow}
      </div>
      <h3
        className="mt-2 mb-3 font-semibold tracking-tight"
        style={{ fontSize: 14, color: "var(--shell-ink)" }}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span
        className="text-[11px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: SaiActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label={`Saved ${state.savedAt.slice(11, 16)}Z.`} />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
