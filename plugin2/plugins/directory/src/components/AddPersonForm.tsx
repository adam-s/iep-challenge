// Intent-first family/student/staff intake. One screen for family intake
// creates parent + student + GUARDIAN_OF + IS_STUDENT + (CASE_MANAGES, if actor
// is a CM) in one user action.
//
// Presentation only (component-logic-separation.md): all UI state + submit
// orchestration live in useAddPersonForm; the intake domain logic (validators,
// id/slug builders, role/edge maps) lives in personIntake.

"use client";

import type { ReactNode } from "react";
import { Button, Select, Text } from "@plugin/ui";
import type { PersonaKind } from "@plugin/domain-rights";
import { humanizeIdentifier } from "@plugin/core";
import {
  INTENT_HINT,
  INTENT_LABEL,
  STAFF_KINDS,
  defaultRoleForKind,
  type Intent,
} from "./personIntake.js";
import {
  useAddPersonForm,
  type AssignableGuardian,
} from "./useAddPersonForm.js";
import styles from "./AddPersonForm.module.css";

interface AddPersonFormProps {
  readonly initialIntent?: Intent;
  // When set, the form runs the "Add or assign a guardian for {title}" flow:
  // search existing parents and assign one in a click (GUARDIAN_OF link only —
  // no duplicate Party), OR type a new name and create + link in one step.
  readonly linkToMatter?: { readonly matterId: string; readonly title: string };
  // Existing family parties NOT already linked to this matter — the
  // assign-an-existing-parent candidates for the search-or-create control.
  readonly assignableGuardians?: readonly AssignableGuardian[];
}

export function AddPersonForm(props: AddPersonFormProps): ReactNode {
  const f = useAddPersonForm({
    ...(props.initialIntent !== undefined
      ? { initialIntent: props.initialIntent }
      : {}),
    ...(props.linkToMatter !== undefined
      ? { linkToMatter: props.linkToMatter }
      : {}),
    ...(props.assignableGuardians !== undefined
      ? { assignableGuardians: props.assignableGuardians }
      : {}),
  });

  // Single-field "Add a guardian for {title}" mode — entered from the matter
  // overview's "Add another guardian or contact" link.
  if (f.guardianMode && props.linkToMatter !== undefined) {
    const target = props.linkToMatter;
    return (
      <form
        onSubmit={f.onSubmit}
        className={styles.form}
        data-component="add-person-form"
      >
        <Text role="prose" as="p">
          Add or assign a guardian for <strong>{target.title}</strong>.
        </Text>
        <label className={styles.field}>
          <Text role="meta" as="span">
            Type the parent's name
          </Text>
          <input
            type="text"
            value={f.parentName}
            onChange={(e) => f.setParentName(e.target.value)}
            placeholder="e.g. Reza Ahmed"
            autoFocus
            className={styles.input}
            disabled={f.submitting}
            data-component="add-person-form-guardian-name"
          />
          <Text role="meta" as="span" color="var(--ui-muted)">
            Pick an existing parent below, or add a new one.
          </Text>
        </label>

        {f.guardianMatches.length > 0 ? (
          <div className={styles.field}>
            <Text role="meta" as="span">
              {f.guardianTyped.length === 0
                ? "Already in the directory — assign in one click"
                : "Matching parents — assign in one click"}
            </Text>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {f.guardianMatches.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={f.submitting}
                  onClick={() => f.assignExisting(g.id)}
                  data-act="directory.attachToMatter"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 8,
                    padding: "10px 12px",
                    textAlign: "left",
                    background: "var(--ui-surface)",
                    border: "1px solid var(--ui-hairline-soft)",
                    borderRadius: 6,
                    cursor: f.submitting ? "default" : "pointer",
                  }}
                >
                  <Text role="body-row" as="span">
                    {g.displayName}
                  </Text>
                  <Text role="meta" as="span">
                    {g.role} · Assign →
                  </Text>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {f.guardianExactMatch !== undefined ? (
          <Text role="meta" as="p" color="var(--ui-muted)">
            “{f.guardianExactMatch.displayName}” is already in the directory —
            assign them above to avoid a duplicate, or add a new parent below.
          </Text>
        ) : null}

        {f.error !== undefined ? (
          <Text role="meta" as="p" color="var(--ui-danger)">
            {f.error}
          </Text>
        ) : null}
        <footer className={styles.footer}>
          <Button
            type="button"
            variant="secondary"
            onClick={f.cancel}
            disabled={f.submitting}
            data-component="add-person-form-guardian-cancel"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={f.submitting}
            data-component="add-person-form-guardian-submit"
          >
            {f.submitting
              ? "Saving…"
              : f.guardianCanAddNew
                ? `Add "${f.guardianTyped}" as a new parent`
                : "Add a new parent"}
          </Button>
        </footer>
      </form>
    );
  }

  return (
    <form
      onSubmit={f.onSubmit}
      className={styles.form}
      data-component="add-person-form"
    >
      {props.linkToMatter !== undefined && (
        <Text role="prose" as="p">
          Linking to <strong>{props.linkToMatter.title}</strong>.
        </Text>
      )}
      <fieldset className={styles.intentGroup}>
        <legend className={styles.intentLegend}>Who are you adding?</legend>
        <div className={styles.intentRow}>
          {(["family", "transfer_in", "student", "staff"] as readonly Intent[]).map(
            (opt) => (
              <label
                key={opt}
                className={`${styles.intentCard}${f.intent === opt ? ` ${styles.intentCardSelected}` : ""}`}
              >
                <input
                  type="radio"
                  name="intent"
                  value={opt}
                  checked={f.intent === opt}
                  onChange={() => f.setIntent(opt)}
                  disabled={f.submitting}
                  className={styles.intentRadio}
                  data-component="add-person-form-intent-radio"
                />
                <Text role="body-row" as="span">
                  {INTENT_LABEL[opt]}
                </Text>
                <Text role="meta" as="span">
                  {INTENT_HINT[opt]}
                </Text>
              </label>
            ),
          )}
        </div>
      </fieldset>

      {f.intent === "family" && (
        <>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Parent or guardian
            </Text>
            <input
              type="text"
              value={f.parentName}
              onChange={(e) => f.setParentName(e.target.value)}
              placeholder="e.g. Lena Ahmed"
              required
              autoFocus
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-family-parent"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Their student
            </Text>
            <input
              type="text"
              value={f.studentName}
              onChange={(e) => f.setStudentName(e.target.value)}
              placeholder="e.g. Tahlia Ahmed"
              required
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-family-student"
            />
          </label>
        </>
      )}

      {f.intent === "transfer_in" && (
        <>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Parent or guardian
            </Text>
            <input
              type="text"
              value={f.parentName}
              onChange={(e) => f.setParentName(e.target.value)}
              placeholder="e.g. Jordan Brennan"
              required
              autoFocus
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-transfer-parent"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Their student
            </Text>
            <input
              type="text"
              value={f.studentName}
              onChange={(e) => f.setStudentName(e.target.value)}
              placeholder="e.g. Marcus Brennan"
              required
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-transfer-student"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Prior district
            </Text>
            <input
              type="text"
              value={f.priorDistrict}
              onChange={(e) => f.setPriorDistrict(e.target.value)}
              placeholder="e.g. Riverbend Elementary, Maple Park USD"
              required
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-prior-district"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Date of the prior IEP
            </Text>
            <input
              type="date"
              value={f.priorIepDate}
              onChange={(e) => f.setPriorIepDate(e.target.value)}
              required
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-prior-iep-date"
            />
          </label>
          <Text role="meta" as="p">
            Adds the student, the parent, and a 30-day comparable-services clock
            starting today (§300.323(e)). You'll choose to adopt the prior IEP
            or convene the team on the student's page.
          </Text>
        </>
      )}

      {f.intent === "student" && (
        <label className={styles.field}>
          <Text role="meta" as="span">
            Student
          </Text>
          <input
            type="text"
            value={f.studentName}
            onChange={(e) => f.setStudentName(e.target.value)}
            placeholder="e.g. Tahlia Ahmed"
            required
            autoFocus
            className={styles.input}
            disabled={f.submitting}
            data-component="add-person-form-student-only"
          />
        </label>
      )}

      {f.intent === "staff" && (
        <>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Role
            </Text>
            <Select
              value={f.staffKind}
              onChange={(v) => f.changeStaffKind(v as PersonaKind)}
              disabled={f.submitting}
              options={STAFF_KINDS.map((k) => ({
                value: k,
                label: humanizeIdentifier(k),
              }))}
              ariaLabel="Role"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Name
            </Text>
            <input
              type="text"
              value={f.staffName}
              onChange={(e) => f.setStaffName(e.target.value)}
              placeholder="e.g. Jordan Park"
              required
              autoFocus
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-staff-name"
            />
          </label>
          <label className={styles.field}>
            <Text role="meta" as="span">
              Title (optional)
            </Text>
            <input
              type="text"
              value={f.staffRole}
              onChange={(e) => f.setStaffRole(e.target.value)}
              placeholder={defaultRoleForKind(f.staffKind)}
              className={styles.input}
              disabled={f.submitting}
              data-component="add-person-form-staff-role"
            />
          </label>
        </>
      )}

      {f.error !== undefined ? (
        <Text role="meta" as="p" color="var(--ui-danger)">
          {f.error}
        </Text>
      ) : null}

      <footer className={styles.footer}>
        <Button
          type="button"
          variant="secondary"
          onClick={f.cancel}
          disabled={f.submitting}
          data-component="add-person-form-cancel"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={f.submitting}
          data-component="add-person-form-submit"
        >
          {f.submitting
            ? "Adding…"
            : f.intent === "family"
              ? "Add family"
              : f.intent === "student"
                ? "Add student"
                : f.intent === "transfer_in"
                  ? "Open 30-day stopgap"
                  : "Add staff member"}
        </Button>
      </footer>
    </form>
  );
}
