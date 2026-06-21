"use client";

import { type ReactNode } from "react";
import { Avatar, Text, personaKindToAvatarTone } from "@plugin/ui";
import { MultiSelectPicker } from "./MultiSelectPicker.js";
import styles from "./RecipientPicker.module.css";

export interface CandidateParty {
  readonly id: string;
  readonly displayName: string;
  readonly role: string;
  readonly initials: string;
  readonly kind: string;
}

interface RecipientPickerProps {
  readonly candidates: readonly CandidateParty[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly placeholder?: string;
}

const getId = (c: CandidateParty): string => c.id;
const matches = (c: CandidateParty, q: string): boolean =>
  c.displayName.toLowerCase().includes(q) || c.role.toLowerCase().includes(q);

// Recipient-flavored config over MultiSelectPicker: a person matcher + the
// pill chip + the avatar/name/role option row. No controller wiring, no shell.
export function RecipientPicker(props: RecipientPickerProps): ReactNode {
  return (
    <MultiSelectPicker<CandidateParty>
      name="recipient-picker"
      candidates={props.candidates}
      selectedIds={props.selectedIds}
      onChange={props.onChange}
      getId={getId}
      matches={matches}
      placeholder={props.placeholder ?? "Search recipients…"}
      emptyAddedHint="No more recipients to add."
      optionClassName={styles.optionLayout}
      renderChip={(s, onRemove) => <RecipientChip party={s} onRemove={onRemove} />}
      renderOption={(c) => (
        <>
          <Avatar
            initials={c.initials}
            tone={personaKindToAvatarTone(c.kind)}
            size={24}
          />
          <div className={styles.optionBody}>
            <Text role="body-row" as="span">
              {c.displayName}
            </Text>
            <Text role="meta" as="span">
              {c.role}
            </Text>
          </div>
        </>
      )}
    />
  );
}

function RecipientChip(props: {
  party: CandidateParty;
  onRemove: () => void;
}): ReactNode {
  return (
    <span data-component="recipient-picker-chip" className={styles.chip}>
      <Avatar
        initials={props.party.initials}
        tone={personaKindToAvatarTone(props.party.kind)}
        size={18}
      />
      <span className={styles.chipLabel}>{props.party.displayName}</span>
      <button
        type="button"
        aria-label={`Remove ${props.party.displayName}`}
        onClick={(e) => {
          e.stopPropagation();
          props.onRemove();
        }}
        data-component="recipient-picker-chip-remove"
        className={styles.chipRemove}
      >
        ×
      </button>
    </span>
  );
}
