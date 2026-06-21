/**
 * PeopleAdminPage — the admin People registry (the directory's person records).
 * The reusable pieces now live in @keystone/ui: `ScrollTable` (fixed header /
 * scrolling body / pinned footer) + `Pager`, and the data engine is the generic
 * `useResourceList` (via `usePeople`). This page is just the People-specific
 * declaration: the columns, the row cells, and the create/edit form. Delete is
 * SOFT (active:false). Administrators only — the page affords the gate the server
 * enforces (peopleAdminPolicy).
 */
import { useState, type FormEvent } from "react";
import { Pencil, UserCheck, UserMinus, UserPlus } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Field,
  FormDialog,
  Heading,
  Input,
  Pager,
  ScrollTable,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
  TableCell,
  TableHead,
  TableRow,
  Text,
} from "@keystone/ui";
import { useIdentity } from "@keystone/frontend-plugin-api";
import { PERSONA_KINDS, type Person, type PersonaKind } from "@keystone/plugin-caseload-common";
import { usePeople } from "./usePeople.js";
import { Breadcrumbs, HOME_CRUMB } from "./Breadcrumbs.js";

const PAGE_SIZE = 25;

const humanKind = (k: string): string => k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "?";

interface Draft {
  readonly displayName: string;
  readonly kind: PersonaKind;
  readonly email: string;
}

/**
 * The create/edit form — the same FormDialog + Field harness for both (an empty
 * person adds, a seeded one edits). Save commits the draft + closes via `done`;
 * a blank name is a no-op. Fields reset to their initial on close.
 */
function PersonDialog(props: {
  readonly trigger: React.ReactNode;
  readonly title: string;
  readonly submitLabel: string;
  readonly submitting: boolean;
  readonly person?: Person;
  readonly onSubmit: (draft: Draft, done: () => void) => void;
}) {
  const initialName = props.person?.displayName ?? "";
  const initialKind: PersonaKind = props.person?.kind ?? "family";
  const initialEmail = props.person?.email ?? "";
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(initialName);
  const [kind, setKind] = useState<PersonaKind>(initialKind);
  const [email, setEmail] = useState(initialEmail);

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed === "") return;
    props.onSubmit({ displayName: trimmed, kind, email: email.trim() }, () => setOpen(false));
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setDisplayName(initialName);
          setKind(initialKind);
          setEmail(initialEmail);
        }
      }}
      trigger={props.trigger}
      title={props.title}
      description="Name, role, and an optional email. Relationships are set on the case."
      className="max-w-md"
      onSubmit={submit}
      saveLabel={props.submitLabel}
      submitting={props.submitting}
    >
      <div className="grid gap-4">
        <Field label="Full name" required>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Full name" autoFocus />
        </Field>
        <Field label="Role">
          <Select value={kind} onValueChange={(v) => setKind(v as PersonaKind)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERSONA_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {humanKind(k)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@lincoln.k12" />
        </Field>
      </div>
    </FormDialog>
  );
}

/** One person row. */
function PersonRow(props: { readonly person: Person; readonly submitting: boolean; readonly onEdit: (draft: Draft, done: () => void) => void; readonly onToggle: () => void }) {
  const p = props.person;
  return (
    <TableRow className={p.active ? undefined : "opacity-55"}>
      <TableCell className="px-4">
        <div className="flex items-center gap-2.5">
          <Avatar className="size-7">
            <AvatarFallback className="text-[11px]">{initials(p.displayName)}</AvatarFallback>
          </Avatar>
          <span className="font-medium text-foreground">{p.displayName}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="secondary">{humanKind(p.kind)}</Badge>
      </TableCell>
      <TableCell className="text-muted-foreground">{p.email ?? "—"}</TableCell>
      <TableCell>
        {p.active ? <StatusPill tone="success">Active</StatusPill> : <StatusPill tone="neutral">Inactive</StatusPill>}
      </TableCell>
      <TableCell className="px-4 text-right">
        <div className="flex items-center justify-end gap-1">
          <PersonDialog
            title="Edit person"
            submitLabel="Save changes"
            person={p}
            submitting={props.submitting}
            onSubmit={props.onEdit}
            trigger={
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.displayName}`}>
                <Pencil className="size-4" aria-hidden />
              </Button>
            }
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={p.active ? `Deactivate ${p.displayName}` : `Reactivate ${p.displayName}`}
            disabled={props.submitting}
            onClick={props.onToggle}
          >
            {p.active ? (
              <UserMinus className="size-4 text-muted-foreground" aria-hidden />
            ) : (
              <UserCheck className="size-4 text-success" aria-hidden />
            )}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

const COLUMNS = (
  <>
    <TableHead className="px-4">Name</TableHead>
    <TableHead>Role</TableHead>
    <TableHead>Email</TableHead>
    <TableHead>Status</TableHead>
    <TableHead className="px-4 text-right">Actions</TableHead>
  </>
);

/** A full-width message row (loading / error / empty) spanning all columns. */
function MessageRow(props: { readonly children: React.ReactNode; readonly tone?: "muted" | "danger" }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={5} className={`px-4 py-6 ${props.tone === "danger" ? "text-danger" : "text-muted-foreground"}`}>
        {props.children}
      </TableCell>
    </TableRow>
  );
}

export function PeopleAdminPage() {
  const me = useIdentity();
  const [page, setPage] = useState(1);
  const { people, create, update } = usePeople(page, PAGE_SIZE);

  // Affordance only — the server enforces peopleAdminPolicy on every endpoint.
  if (me.kind !== "administrator") {
    return (
      <div className="flex h-full flex-col">
        <div className="mb-1.5">
          <Breadcrumbs items={[HOME_CRUMB, { label: "People" }]} />
        </div>
        <Heading level={1}>People</Heading>
        <div className="mt-4">
          <Text tone="muted">Administrators only.</Text>
        </div>
      </div>
    );
  }

  const data = people.data;
  const total = data?.total ?? 0;
  const rows = data?.people ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-4 pb-4">
        <div className="min-w-0">
          <div className="mb-1.5">
            <Breadcrumbs items={[HOME_CRUMB, { label: "People" }]} />
          </div>
          <Heading level={1}>People</Heading>
        </div>
        <PersonDialog
          title="Add a person"
          submitLabel="Add person"
          submitting={create.isPending}
          onSubmit={(draft, done) => create.mutate(draft, { onSuccess: () => { setPage(1); done(); } })}
          trigger={
            <Button size="sm">
              <UserPlus className="size-4" aria-hidden />
              New person
            </Button>
          }
        />
      </div>

      <ScrollTable header={COLUMNS} footer={<Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />}>
        {people.isPending ? (
          <MessageRow>Loading…</MessageRow>
        ) : people.isError ? (
          <MessageRow tone="danger">Couldn’t load people.</MessageRow>
        ) : rows.length === 0 ? (
          <MessageRow>No people yet.</MessageRow>
        ) : (
          rows.map((p) => (
            <PersonRow
              key={p.id}
              person={p}
              submitting={update.isPending}
              onEdit={(draft, done) => update.mutate({ id: p.id, ...draft }, { onSuccess: done })}
              onToggle={() => update.mutate({ id: p.id, active: !p.active })}
            />
          ))
        )}
      </ScrollTable>
    </div>
  );
}
