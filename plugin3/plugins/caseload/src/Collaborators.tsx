/**
 * Collaborators — the matter team in Settings (GitHub's repo "Collaborators"):
 * a roster of who's on the case + their relationship, and — for grantors only —
 * an "Add people" modal that searches the directory of personas and grants access
 * directly (no invite/accept). The server is the authoritative gate; the
 * add/remove controls are an AFFORDANCE shown to staff (administrator | case
 * manager). Composed only from @keystone/ui (shadcn Dialog + Command).
 */
import { useState } from "react";
import { UserPlus, X } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  FormDialog,
  SectionLabel,
  Text,
} from "@keystone/ui";
import { useApi, useIdentity, identityApiRef } from "@keystone/frontend-plugin-api";
import { KIND_TO_PREDICATE } from "@keystone/plugin-caseload-common";
import { DirectoryPredicate, PREDICATE_LABEL } from "@keystone/plugin-directory-common";
import { useCollaborators } from "./useCollaborators.js";

const humanKind = (kind: string): string => kind.replace(/_/g, " ");
const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "?";

export function Collaborators({ matterId }: { readonly matterId: string }) {
  const me = useIdentity();
  const identity = useApi(identityApiRef);
  const { collaborators, add, remove } = useCollaborators(matterId);
  const [open, setOpen] = useState(false);

  // Affordance only — the server enforces collaboratorGrantPolicy regardless.
  const canGrant = me.kind === "administrator" || me.kind === "case_manager";

  const roster = collaborators.data ?? [];
  const onTeam = new Set(roster.map((c) => c.personId));
  // Addable = STAFF personas (kind maps to a predicate, but not GUARDIAN_OF/IS_STUDENT —
  // the family/student are distinct parties managed elsewhere), not already on the team.
  const addable = identity.availablePersonas().filter((p) => {
    const predicate = KIND_TO_PREDICATE[p.kind];
    return predicate !== undefined && predicate !== DirectoryPredicate.GUARDIAN_OF && predicate !== DirectoryPredicate.IS_STUDENT && !onTeam.has(p.id);
  });

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Collaborators</SectionLabel>
        {canGrant ? (
          <FormDialog
            open={open}
            onOpenChange={setOpen}
            trigger={
              <Button size="sm" variant="outline">
                <UserPlus className="size-4" aria-hidden />
                Add people
              </Button>
            }
            title="Add people to this case"
            description="Search by name or role. They’re added immediately."
            className="max-w-md"
            bodyClassName="p-0"
          >
            <Command>
              <CommandInput placeholder="Find people" />
              <CommandList>
                <CommandEmpty>No people to add.</CommandEmpty>
                <CommandGroup>
                  {addable.map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`${p.id} ${p.kind}`}
                      disabled={add.isPending}
                      onSelect={() => add.mutate({ personId: p.id, kind: p.kind }, { onSuccess: () => setOpen(false) })}
                    >
                      <Avatar className="size-6"><AvatarFallback className="text-[10px]">{initials(p.id)}</AvatarFallback></Avatar>
                      <span className="font-medium text-foreground">{p.id}</span>
                      <span className="text-muted-foreground">· {humanKind(p.kind)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </FormDialog>
        ) : null}
      </div>

      {collaborators.isPending ? (
        <Text tone="muted">Loading…</Text>
      ) : collaborators.isError ? (
        <p className="text-sm text-destructive">Couldn’t load collaborators.</p>
      ) : roster.length === 0 ? (
        <Text tone="muted">No collaborators yet.</Text>
      ) : (
        <ul className="divide-y rounded-md border">
          {roster.map((c) => (
            <li key={`${c.personId}:${c.predicate}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <Avatar className="size-7"><AvatarFallback className="text-[11px]">{initials(c.displayName)}</AvatarFallback></Avatar>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{c.displayName}</span>
                <span className="text-muted-foreground"> · {PREDICATE_LABEL[c.predicate] ?? c.predicate}</span>
              </span>
              {canGrant ? (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove ${c.displayName}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate({ personId: c.personId, predicate: c.predicate })}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
