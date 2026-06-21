/**
 * FamilyPanel — the family (parents/guardians) on a student's Detail tab. The
 * guardian is a distinct, legally-central party (§300.30), so it has its own home
 * here (NOT in staff Collaborators). The team can see the family; grantors (admin |
 * case manager) can ADD a guardian, CHANGE the relationship, or REMOVE one — all
 * through the consistent FormDialog modal (add/edit) + a confirm (remove). Identity
 * lives on the person; the relationship is the editable per-student attribute.
 */
import { useState, type FormEvent } from "react";
import { Pencil, UserPlus, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Field,
  FormDialog,
  SectionLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
} from "@keystone/ui";
import { useIdentity } from "@keystone/frontend-plugin-api";
import { GUARDIAN_RELATIONSHIPS, type GuardianRelationship, type GuardianView } from "@keystone/plugin-caseload-common";
import { useGuardians } from "./useGuardians.js";
import { GuardianFields, EMPTY_GUARDIAN, toGuardianInput, type GuardianFormValue } from "./GuardianFields.js";

const humanRelationship = (r: string | undefined): string => (r === undefined ? "Guardian" : r.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()));
const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "?";

/** Add a guardian (existing or new) — the shared GuardianFields inside a FormDialog. */
function AddGuardianDialog(props: { readonly submitting: boolean; readonly onSubmit: (input: NonNullable<ReturnType<typeof toGuardianInput>>, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<GuardianFormValue>(EMPTY_GUARDIAN);

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const input = toGuardianInput(value);
    if (input === null) return;
    props.onSubmit(input, () => setOpen(false));
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setValue(EMPTY_GUARDIAN);
      }}
      trigger={
        <Button size="sm" variant="outline">
          <UserPlus className="size-4" aria-hidden />
          Add guardian
        </Button>
      }
      title="Add a guardian"
      description="Search for an existing person or create a new one, then set their relationship."
      className="max-w-md"
      onSubmit={submit}
      saveLabel="Add guardian"
      submitting={props.submitting}
    >
      <div className="grid gap-4">
        <GuardianFields value={value} onChange={setValue} />
      </div>
    </FormDialog>
  );
}

/** Change a guardian's relationship — a single Select inside the same FormDialog. */
function EditRelationshipDialog(props: { readonly guardian: GuardianView; readonly submitting: boolean; readonly onSubmit: (relationship: GuardianRelationship, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const initial: GuardianRelationship | "" = props.guardian.relationship ?? "";
  const [relationship, setRelationship] = useState<GuardianRelationship | "">(initial);

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (relationship === "") return;
    props.onSubmit(relationship, () => setOpen(false));
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setRelationship(initial);
      }}
      trigger={
        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${props.guardian.displayName}`}>
          <Pencil className="size-4" aria-hidden />
        </Button>
      }
      title={`${props.guardian.displayName}'s relationship`}
      description="How this guardian relates to the student."
      className="max-w-sm"
      onSubmit={submit}
      saveLabel="Save"
      submitting={props.submitting}
    >
      <Field label="Relationship" required>
        <Select value={relationship} onValueChange={(v) => setRelationship(v as GuardianRelationship)}>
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
    </FormDialog>
  );
}

function GuardianRow(props: {
  readonly guardian: GuardianView;
  readonly canManage: boolean;
  readonly submitting: boolean;
  readonly onEdit: (relationship: GuardianRelationship, done: () => void) => void;
  readonly onRemove: () => void;
}) {
  const g = props.guardian;
  return (
    <li className="flex items-center gap-3 px-3 py-2.5 text-sm">
      <Avatar className="size-7">
        <AvatarFallback className="text-[11px]">{initials(g.displayName)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-medium text-foreground">{g.displayName}</span>
          <Badge variant="secondary">{humanRelationship(g.relationship)}</Badge>
        </span>
        {g.email !== null ? <span className="block text-xs text-muted-foreground">{g.email}</span> : null}
      </span>
      {props.canManage ? (
        <span className="flex items-center gap-1">
          <EditRelationshipDialog guardian={g} submitting={props.submitting} onSubmit={props.onEdit} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${g.displayName}`} disabled={props.submitting}>
                <X className="size-4" aria-hidden />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {g.displayName} as a guardian?</AlertDialogTitle>
                <AlertDialogDescription>
                  This ends their guardianship on this case. {g.displayName} stays in the directory and can be added back later.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={props.onRemove}>Remove</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </span>
      ) : null}
    </li>
  );
}

export function FamilyPanel({ matterId }: { readonly matterId: string }) {
  const me = useIdentity();
  const { guardians, add, update, remove } = useGuardians(matterId);
  // Affordance only — the server enforces collaboratorGrantPolicy on every mutation.
  const canManage = me.kind === "administrator" || me.kind === "case_manager";
  const rows = guardians.data ?? [];

  return (
    <div className="grid max-w-2xl gap-3">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Family</SectionLabel>
        {canManage ? <AddGuardianDialog submitting={add.isPending} onSubmit={(input, done) => add.mutate(input, { onSuccess: done })} /> : null}
      </div>

      {guardians.isPending ? (
        <Text tone="muted">Loading…</Text>
      ) : guardians.isError ? (
        <p className="text-sm text-destructive">Couldn’t load the family.</p>
      ) : rows.length === 0 ? (
        <Text tone="muted">No parent or guardian on this case yet.</Text>
      ) : (
        <ul className="divide-y rounded-md border">
          {rows.map((g) => (
            <GuardianRow
              key={g.personId}
              guardian={g}
              canManage={canManage}
              submitting={update.isPending || remove.isPending}
              onEdit={(relationship, done) => update.mutate({ personId: g.personId, relationship }, { onSuccess: done })}
              onRemove={() => remove.mutate({ personId: g.personId })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
