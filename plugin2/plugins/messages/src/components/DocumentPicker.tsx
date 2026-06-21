"use client";

import { type ReactNode } from "react";
import { DateTime, Text } from "@plugin/ui";
import { DocumentIcon } from "../icons/DocumentIcon.js";
import { MultiSelectPicker } from "./MultiSelectPicker.js";
import styles from "./DocumentPicker.module.css";

export interface CandidateDocument {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly typeLabel: string;
  readonly updatedAt: string;

  readonly visibleTo?: readonly string[];
}

interface DocumentPickerProps {
  readonly candidates: readonly CandidateDocument[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly placeholder?: string;

  readonly restrictToPartyIds?: readonly string[];
}

const getId = (c: CandidateDocument): string => c.id;
const matches = (c: CandidateDocument, q: string): boolean =>
  c.title.toLowerCase().includes(q) || c.typeLabel.toLowerCase().includes(q);

// Document-flavored config over MultiSelectPicker: a doc matcher, the
// visibility prefilter (only attach docs every selected recipient can read),
// the square chip + the title/type + date option row.
export function DocumentPicker(props: DocumentPickerProps): ReactNode {
  const restrict = props.restrictToPartyIds;
  return (
    <MultiSelectPicker<CandidateDocument>
      name="document-picker"
      candidates={props.candidates}
      selectedIds={props.selectedIds}
      onChange={props.onChange}
      getId={getId}
      matches={matches}
      prefilter={(c) => {
        if (restrict === undefined || restrict.length === 0) return true;
        if (c.visibleTo === undefined) return true;
        const visible = c.visibleTo;
        return restrict.every((id) => visible.includes(id));
      }}
      placeholder={props.placeholder ?? "Search documents…"}
      emptyAddedHint="No more documents to attach."
      optionClassName={styles.optionLayout}
      renderChip={(s, onRemove) => <AttachmentChip doc={s} onRemove={onRemove} />}
      renderOption={(c) => (
        <>
          <div className={styles.optionTitleLine}>
            <Text role="body-row" as="span">
              {c.title}
            </Text>
            <Text role="meta" as="span">
              · {c.typeLabel}
            </Text>
          </div>
          <DateTime
            iso={c.updatedAt}
            format="day"
            role="meta"
            color="var(--ui-subtle)"
          />
        </>
      )}
    />
  );
}

function AttachmentChip(props: {
  doc: CandidateDocument;
  onRemove: () => void;
}): ReactNode {
  return (
    <span data-component="document-picker-chip" className={styles.chip}>
      <span aria-hidden="true" className={styles.chipGlyph}>
        <DocumentIcon size={12} />
      </span>
      <span className={styles.chipLabel}>{props.doc.title}</span>
      <button
        type="button"
        aria-label={`Remove ${props.doc.title}`}
        onClick={(e) => {
          e.stopPropagation();
          props.onRemove();
        }}
        data-component="document-picker-chip-remove"
        className={styles.chipRemove}
      >
        ×
      </button>
    </span>
  );
}
