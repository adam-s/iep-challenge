// EditPersonForm — presentation only (component-logic-separation.md). UI state
// + the diff-only updatePerson orchestration live in useEditPersonForm.
"use client";

import type { ReactNode } from "react";
import { Button, Text } from "@plugin/ui";
import {
  useEditPersonForm,
  type EditPersonInitial,
} from "./useEditPersonForm.js";
import styles from "./AddPersonForm.module.css";

export type { EditPersonInitial };

interface EditPersonFormProps {
  readonly initial: EditPersonInitial;
}

export function EditPersonForm(props: EditPersonFormProps): ReactNode {
  const f = useEditPersonForm(props.initial);

  return (
    <form
      onSubmit={f.onSubmit}
      className={styles.form}
      data-component="edit-person-form"
    >
      <label className={styles.field}>
        <Text role="meta" as="span">
          Display name
        </Text>
        <input
          type="text"
          value={f.displayName}
          onChange={(e) => f.setDisplayName(e.target.value)}
          required
          autoFocus
          className={styles.input}
          disabled={f.submitting}
          data-component="edit-person-form-display-name"
        />
      </label>

      <label className={styles.field}>
        <Text role="meta" as="span">
          Role label
        </Text>
        <input
          type="text"
          value={f.role}
          onChange={(e) => f.setRole(e.target.value)}
          className={styles.input}
          disabled={f.submitting}
          data-component="edit-person-form-role"
        />
      </label>

      <label className={styles.field}>
        <Text role="meta" as="span">
          Initials
        </Text>
        <input
          type="text"
          value={f.initials}
          onChange={(e) => f.setInitials(e.target.value.toUpperCase())}
          maxLength={3}
          className={styles.input}
          disabled={f.submitting}
          data-component="edit-person-form-initials"
        />
      </label>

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
          data-component="edit-person-form-cancel"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={f.submitting || !f.dirty}
          data-act="directory.updatePerson"
        >
          {f.submitting ? "Saving…" : "Save changes"}
        </Button>
      </footer>
    </form>
  );
}
