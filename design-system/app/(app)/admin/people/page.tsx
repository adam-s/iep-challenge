"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { Heading } from "@/components/ui/heading";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Input } from "@/components/ui/input";
import { SectionLabel } from "@/components/ui/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  directory,
  DIRECTORY_ROLES,
  type DirectoryPerson,
  type DirectoryRole,
} from "@/lib/sample/directory";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

// Role → the canonical status tone (one closed set, never hand-rolled).
const ROLE_TONE: Record<DirectoryRole, "neutral" | "info" | "accent" | "ok"> = {
  "Case manager": "accent",
  Family: "info",
  Teacher: "neutral",
  Evaluator: "neutral",
  "Service provider": "neutral",
  Administrator: "accent",
  Student: "ok",
};

// The pager's visible items — a 1-based window with ellipses for long ranges.
function pageWindow(current: number, count: number): (number | "ellipsis")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const items: (number | "ellipsis")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(count - 1, current + 1);
  if (left > 2) items.push("ellipsis");
  for (let p = left; p <= right; p++) items.push(p);
  if (right < count - 1) items.push("ellipsis");
  items.push(count);
  return items;
}

type Draft = { name: string; role: DirectoryRole; email: string };

// PersonDialog — the create/edit form, the same FormDialog + Field harness for
// both (an empty draft adds, a seeded one edits). Save commits the draft and
// closes (DialogClose); a blank name is a no-op.
function PersonDialog({
  trigger,
  title,
  initial,
  submitLabel,
  onSubmit,
}: {
  trigger: React.ReactNode;
  title: string;
  initial?: DirectoryPerson;
  submitLabel: string;
  onSubmit: (draft: Draft) => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [role, setRole] = React.useState<DirectoryRole>(initial?.role ?? "Family");
  const [email, setEmail] = React.useState(initial?.email ?? "");

  const submit = () => {
    const trimmed = name.trim();
    if (trimmed === "") return;
    onSubmit({ name: trimmed, role, email: email.trim() });
  };

  return (
    <FormDialog
      trigger={trigger}
      title={title}
      description="Name, role, and an optional email. Everything else is set on the case."
      footer={
        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button onClick={submit}>{submitLabel}</Button>
          </DialogClose>
        </div>
      }
    >
      <div className="grid gap-4">
        <Field label="Full name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
        </Field>
        <Field label="Role">
          <Select value={role} onValueChange={(v) => setRole(v as DirectoryRole)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIRECTORY_ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@lincoln.k12"
          />
        </Field>
      </div>
    </FormDialog>
  );
}

export default function PeopleAdminPage() {
  const [rows, setRows] = React.useState<DirectoryPerson[]>(() => directory);
  const [page, setPage] = React.useState(1);

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);
  const from = total === 0 ? 0 : start + 1;
  const to = Math.min(start + PAGE_SIZE, total);

  const create = (d: Draft) => {
    const person: DirectoryPerson = {
      id: crypto.randomUUID(),
      name: d.name,
      initials: d.name
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0]!)
        .slice(0, 2)
        .join("")
        .toUpperCase(),
      role: d.role,
      email: d.email,
      active: true,
    };
    setRows((r) => [person, ...r]);
    setPage(1);
  };
  const edit = (id: string, d: Draft) =>
    setRows((r) => r.map((p) => (p.id === id ? { ...p, ...d } : p)));
  const setActive = (id: string, active: boolean) =>
    setRows((r) => r.map((p) => (p.id === id ? { ...p, active } : p)));

  return (
    <div
      className="flex h-[calc(100svh-3.5rem)] flex-col"
      style={{ paddingInline: "var(--page-gutter)" }}
    >
      {/* Header — title + the create affordance. Compact so the table fills the rest. */}
      <div className="flex items-center justify-between gap-4 py-4">
        <div className="min-w-0">
          <SectionLabel>Admin · Directory</SectionLabel>
          <Heading variant="section" className="mt-0.5">
            People
          </Heading>
        </div>
        <PersonDialog
          title="Add a person"
          submitLabel="Add person"
          onSubmit={create}
          trigger={
            <Button>
              <UserPlus strokeWidth={1.75} />
              New person
            </Button>
          }
        />
      </div>

      {/* The table card fills the remaining height: a flex column whose body is
          the only scroll region, with a pinned header (sticky thead) and a pinned
          footer pager. `min-h-0` lets the scroll region actually shrink+scroll. */}
      <div className="mb-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full caption-bottom text-sm">
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-4">Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="px-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((p) => (
                <TableRow key={p.id} className={cn(!p.active && "opacity-60")}>
                  <TableCell className="px-4">
                    <div className="flex items-center gap-2">
                      <InitialsAvatar name={p.name} initials={p.initials} size="sm" muted />
                      <span className="font-medium text-foreground">{p.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" tone={ROLE_TONE[p.role]}>
                      {p.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.email}</TableCell>
                  <TableCell>
                    {p.active ? (
                      <Badge variant="outline" tone="ok">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" tone="neutral">
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <PersonDialog
                        title="Edit person"
                        submitLabel="Save changes"
                        initial={p}
                        onSubmit={(d) => edit(p.id, d)}
                        trigger={
                          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`}>
                            <Pencil strokeWidth={1.75} />
                          </Button>
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={p.active ? `Deactivate ${p.name}` : `Reactivate ${p.name}`}
                        onClick={() => setActive(p.id, !p.active)}
                      >
                        {p.active ? (
                          <UserMinus strokeWidth={1.75} className="text-muted-foreground" />
                        ) : (
                          <UserCheck strokeWidth={1.75} className="text-status-ok-fg" />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </table>
        </div>

        {/* Footer — pinned. Row count + the pager. */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-border px-4 py-3">
          <span className="text-label text-muted-foreground">
            {from}–{to} of {total}
          </span>
          <nav className="flex items-center gap-1" aria-label="Pagination">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft strokeWidth={1.75} />
            </Button>
            {pageWindow(current, pageCount).map((item, i) =>
              item === "ellipsis" ? (
                <span key={`e${i}`} className="px-1.5 text-label text-muted-foreground">
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  variant={item === current ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-label={`Page ${item}`}
                  aria-current={item === current ? "page" : undefined}
                  onClick={() => setPage(item)}
                >
                  {item}
                </Button>
              ),
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next page"
              disabled={current === pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            >
              <ChevronRight strokeWidth={1.75} />
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}
