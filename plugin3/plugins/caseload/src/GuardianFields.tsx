/**
 * GuardianFields — the shared guardian sub-form: a typeahead that searches the
 * existing family people (pick one — reused, never duplicated) or creates a new one
 * inline, a required relationship select, and an email field shown only when adding
 * a new person (an existing person already has identity). Used by BOTH the
 * Add-a-student intake and the Family panel's add-guardian modal, so the two stay
 * consistent. Controlled — the parent owns the value; `toGuardianInput` turns it
 * into the API payload (or null when incomplete).
 */
import { ChevronsUpDown } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxCreateNew,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  Field,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@keystone/ui";
import { GUARDIAN_RELATIONSHIPS, type GuardianFieldsInput, type GuardianRelationship } from "@keystone/plugin-caseload-common";
import { useGuardianCandidates } from "./useGuardianCandidates.js";

const humanRelationship = (r: string): string => r.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** The chosen guardian: an existing person (reused) or a new one to create. */
export type GuardianSel = { mode: "existing"; personId: string; label: string } | { mode: "new"; name: string } | null;

export interface GuardianFormValue {
  readonly guardian: GuardianSel;
  readonly relationship: GuardianRelationship | "";
  readonly email: string;
}

export const EMPTY_GUARDIAN: GuardianFormValue = { guardian: null, relationship: "", email: "" };

/** Build the API payload from the form, or null if it isn't complete enough to submit. */
export function toGuardianInput(v: GuardianFormValue): GuardianFieldsInput | null {
  if (v.guardian === null || v.relationship === "") return null;
  const email = v.email.trim();
  return v.guardian.mode === "existing"
    ? { personId: v.guardian.personId, relationship: v.relationship }
    : { displayName: v.guardian.name, relationship: v.relationship, ...(email !== "" ? { email } : {}) };
}

export function GuardianFields(props: { readonly value: GuardianFormValue; readonly onChange: (v: GuardianFormValue) => void }) {
  const { value, onChange } = props;
  const candidates = useGuardianCandidates();

  return (
    <>
      <Field label="Guardian" required>
        <Combobox
          data={candidates.map((c) => ({ value: c.id, label: c.displayName }))}
          type="people"
          value={value.guardian?.mode === "existing" ? value.guardian.personId : ""}
          onValueChange={(v) => {
            // A picked existing person; the create-new path sets state itself, so
            // ignore the echoed typed value when it matches no candidate.
            const hit = candidates.find((c) => c.id === v);
            if (hit !== undefined) onChange({ ...value, guardian: { mode: "existing", personId: hit.id, label: hit.displayName } });
          }}
        >
          <ComboboxTrigger className="w-full">
            <span className="flex w-full items-center justify-between gap-2 font-normal">
              {value.guardian === null ? (
                <span className="text-muted-foreground">Search or add a guardian…</span>
              ) : value.guardian.mode === "existing" ? (
                value.guardian.label
              ) : (
                <span>
                  Create <span className="font-medium">{value.guardian.name}</span>
                </span>
              )}
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </span>
          </ComboboxTrigger>
          <ComboboxContent>
            <ComboboxInput />
            <ComboboxList>
              <ComboboxEmpty>Type a name, then create a new guardian.</ComboboxEmpty>
              <ComboboxGroup>
                {candidates.map((c) => (
                  <ComboboxItem key={c.id} value={c.id} keywords={[c.displayName, c.email ?? ""]}>
                    <span className="flex flex-col">
                      <span>{c.displayName}</span>
                      {c.email !== null ? <span className="text-xs text-muted-foreground">{c.email}</span> : null}
                    </span>
                  </ComboboxItem>
                ))}
              </ComboboxGroup>
              <ComboboxCreateNew onCreateNew={(name) => onChange({ ...value, guardian: { mode: "new", name } })}>
                {(input) => <span>Create “{input}” as a new guardian</span>}
              </ComboboxCreateNew>
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </Field>

      <Field label="Relationship" required>
        <Select value={value.relationship} onValueChange={(v) => onChange({ ...value, relationship: v as GuardianRelationship })}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select…" />
          </SelectTrigger>
          <SelectContent>
            {GUARDIAN_RELATIONSHIPS.map((r) => (
              <SelectItem key={r} value={r}>
                {humanRelationship(r)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {value.guardian?.mode === "new" ? (
        <Field label="Email">
          <Input type="email" value={value.email} onChange={(e) => onChange({ ...value, email: e.target.value })} placeholder="name@example.com" />
        </Field>
      ) : null}
    </>
  );
}
