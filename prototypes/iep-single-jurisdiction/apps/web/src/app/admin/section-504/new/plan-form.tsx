"use client";

import { SavedIndicator } from "@iep/ui";
import { Plus, Trash2 } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import {
  createSection504PlanAction,
  type CreatePlanState,
} from "./actions";

interface StudentOption {
  id: string;
  displayName: string;
  grade: string | null;
}

interface UserOption {
  id: string;
  displayName: string;
}

interface PlanFormProps {
  students: StudentOption[];
  users: UserOption[];
  defaultEffectiveAt: string;
}

interface AccommodationRow {
  description: string;
  setting: string;
  frequency: string;
}

interface CommitteeRow {
  personId: string;
  role: string;
}

const COMMITTEE_ROLES = [
  { value: "504_coordinator", label: "§504 coordinator" },
  { value: "teacher", label: "Teacher" },
  { value: "parent", label: "Parent / guardian" },
  { value: "evaluator", label: "Evaluator" },
  { value: "administrator", label: "Administrator" },
  { value: "nurse", label: "School nurse" },
  { value: "counselor", label: "Counselor" },
  { value: "other", label: "Other" },
];

export function PlanForm({
  students,
  users,
  defaultEffectiveAt,
}: PlanFormProps) {
  const [state, formAction, pending] = useActionState<
    CreatePlanState,
    FormData
  >(createSection504PlanAction, undefined);

  const [accommodations, setAccommodations] = useState<AccommodationRow[]>([
    { description: "", setting: "", frequency: "" },
  ]);
  const [committee, setCommittee] = useState<CommitteeRow[]>([
    { personId: "", role: "504_coordinator" },
    { personId: "", role: "teacher" },
  ]);

  // Serialized payload sent to the server action; the action parses it
  // and merges with the base FormData fields before calling
  // performMutation.
  const payloadJson = useMemo(
    () =>
      JSON.stringify({
        accommodations: accommodations
          .map((a) => ({
            description: a.description.trim(),
            ...(a.setting.trim() ? { setting: a.setting.trim() } : {}),
            ...(a.frequency.trim() ? { frequency: a.frequency.trim() } : {}),
          }))
          .filter((a) => a.description.length > 0),
        placementCommittee: committee
          .filter((m) => m.personId.length > 0)
          .map((m) => ({
            personId: m.personId,
            ...(m.role ? { role: m.role } : {}),
          })),
      }),
    [accommodations, committee],
  );

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <input type="hidden" name="payloadJson" value={payloadJson} />

      <SectionTitle>Student + dates</SectionTitle>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Student" htmlFor="studentId">
          <select
            id="studentId"
            name="studentId"
            required
            defaultValue=""
            className={inputClass}
            style={inputStyle}
          >
            <option value="" disabled>
              — Select a student —
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.displayName}
                {s.grade ? ` · Grade ${s.grade}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Effective date"
          htmlFor="effectiveAt"
          hint="The day the plan takes effect — typically the date of the §504 committee meeting."
        >
          <input
            id="effectiveAt"
            name="effectiveAt"
            type="date"
            required
            defaultValue={defaultEffectiveAt}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field
          label="Reevaluation cadence (years)"
          htmlFor="reevaluationCadenceYears"
          hint="§104.35(d) — periodic; districts typically use 3."
        >
          <input
            id="reevaluationCadenceYears"
            name="reevaluationCadenceYears"
            type="number"
            min={1}
            max={5}
            defaultValue={3}
            required
            className={inputClass}
            style={inputStyle}
          />
        </Field>
        <Field
          label="Plan coordinator"
          htmlFor="coordinatorPersonId"
          hint="Optional. The staff member who owns follow-through."
        >
          <select
            id="coordinatorPersonId"
            name="coordinatorPersonId"
            defaultValue=""
            className={inputClass}
            style={inputStyle}
          >
            <option value="">— No coordinator —</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.displayName}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Divider />

      <SectionTitle>Basis + activity</SectionTitle>
      <div className="grid grid-cols-1 gap-4">
        {/* The form-field name `handicap_basis` is legacy; the user-facing label has been rewritten to "Qualifying condition" per the person-first language commitment. A schema rename is a separate cycle. */}
        <Field
          label="Qualifying condition"
          htmlFor="handicapBasis"
          hint="§104.3 — the physical or mental impairment. One or two sentences; clinical not required."
        >
          <textarea
            id="handicapBasis"
            name="handicapBasis"
            rows={2}
            maxLength={500}
            required
            className={inputClass}
            style={inputStyle}
          />
        </Field>
        <Field
          label="Major life activity substantially limited"
          htmlFor="majorLifeActivityLimited"
          hint="§104.3 — comma-separate if more than one."
        >
          <input
            id="majorLifeActivityLimited"
            name="majorLifeActivityLimited"
            type="text"
            maxLength={500}
            required
            placeholder="e.g. learning, self-care, concentration"
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <Divider />

      <SectionTitle>Accommodations</SectionTitle>
      <p
        className="-mt-1 mb-3 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        The plan needs a qualifying condition, at least one accommodation
        with a description, and at least two committee members before it
        can be finalized. Each accommodation captures what the classroom
        does, where, and how often.
      </p>
      <ul className="space-y-3">
        {accommodations.map((a, i) => (
          <li
            key={`acc-${i}`}
            className="rounded-md border p-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_180px_auto] md:items-end">
              <Field
                label={`Accommodation #${i + 1}`}
                htmlFor={`accommodation_description_${i}`}
              >
                <input
                  id={`accommodation_description_${i}`}
                  name={`accommodation_description_${i}`}
                  type="text"
                  value={a.description}
                  onChange={(e) =>
                    setAccommodations((rows) =>
                      rows.map((r, ix) =>
                        ix === i ? { ...r, description: e.target.value } : r,
                      ),
                    )
                  }
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              <Field label="Setting" htmlFor={`accommodation_setting_${i}`}>
                <input
                  id={`accommodation_setting_${i}`}
                  name={`accommodation_setting_${i}`}
                  type="text"
                  value={a.setting}
                  placeholder="e.g. all classes"
                  onChange={(e) =>
                    setAccommodations((rows) =>
                      rows.map((r, ix) =>
                        ix === i ? { ...r, setting: e.target.value } : r,
                      ),
                    )
                  }
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              <Field
                label="Frequency"
                htmlFor={`accommodation_frequency_${i}`}
              >
                <input
                  id={`accommodation_frequency_${i}`}
                  name={`accommodation_frequency_${i}`}
                  type="text"
                  value={a.frequency}
                  placeholder="e.g. daily"
                  onChange={(e) =>
                    setAccommodations((rows) =>
                      rows.map((r, ix) =>
                        ix === i ? { ...r, frequency: e.target.value } : r,
                      ),
                    )
                  }
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              <button
                type="button"
                onClick={() =>
                  setAccommodations((rows) => rows.filter((_, ix) => ix !== i))
                }
                disabled={accommodations.length === 1}
                className="self-end rounded-md border bg-white p-1.5 disabled:opacity-40"
                style={{
                  borderColor: "var(--shell-hairline)",
                  color: "var(--shell-muted)",
                }}
                aria-label="Remove accommodation"
              >
                <Trash2 size={13} strokeWidth={1.75} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() =>
          setAccommodations((rows) => [
            ...rows,
            { description: "", setting: "", frequency: "" },
          ])
        }
        className="mt-3 inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      >
        <Plus size={12} strokeWidth={1.75} />
        Add accommodation
      </button>

      <Divider />

      <SectionTitle>Placement committee</SectionTitle>
      <p
        className="-mt-1 mb-3 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        §104.35(c)(3) — a group of persons knowledgeable about the child.
        At least two members are required to finalize.
      </p>
      <ul className="space-y-3">
        {committee.map((m, i) => (
          <li
            key={`com-${i}`}
            className="rounded-md border p-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
              <Field label={`Member #${i + 1}`} htmlFor={`committee_personid_${i}`}>
                <select
                  id={`committee_personid_${i}`}
                  name={`committee_personid_${i}`}
                  value={m.personId}
                  onChange={(e) =>
                    setCommittee((rows) =>
                      rows.map((r, ix) =>
                        ix === i ? { ...r, personId: e.target.value } : r,
                      ),
                    )
                  }
                  className={inputClass}
                  style={inputStyle}
                >
                  <option value="">— Select a staff member —</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Role" htmlFor={`committee_role_${i}`}>
                <select
                  id={`committee_role_${i}`}
                  name={`committee_role_${i}`}
                  value={m.role}
                  onChange={(e) =>
                    setCommittee((rows) =>
                      rows.map((r, ix) =>
                        ix === i ? { ...r, role: e.target.value } : r,
                      ),
                    )
                  }
                  className={inputClass}
                  style={inputStyle}
                >
                  {COMMITTEE_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                onClick={() =>
                  setCommittee((rows) => rows.filter((_, ix) => ix !== i))
                }
                disabled={committee.length === 2}
                className="self-end rounded-md border bg-white p-1.5 disabled:opacity-40"
                style={{
                  borderColor: "var(--shell-hairline)",
                  color: "var(--shell-muted)",
                }}
                aria-label="Remove committee member"
              >
                <Trash2 size={13} strokeWidth={1.75} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() =>
          setCommittee((rows) => [...rows, { personId: "", role: "teacher" }])
        }
        className="mt-3 inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      >
        <Plus size={12} strokeWidth={1.75} />
        Add committee member
      </button>

      <div className="mt-6 flex items-center justify-between gap-3 border-t pt-5" style={{ borderColor: "var(--shell-hairline)" }}>
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Opening plan…" : "Open §504 plan"}
        </button>
      </div>
    </form>
  );
}

const inputClass = "w-full rounded-md border bg-white px-3 py-1.5 text-sm";
const inputStyle = {
  borderColor: "var(--shell-hairline)",
  color: "var(--shell-ink)",
} as const;

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5">
      <span
        className="text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em]"
      style={{ color: "var(--shell-accent)" }}
    >
      {children}
    </h3>
  );
}

function Divider() {
  return (
    <hr
      className="my-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    />
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: CreatePlanState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Opening plan…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) return <SavedIndicator label="Opened." />;
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn't open: {state.error}
    </span>
  );
}
