"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronsUpDownIcon } from "lucide-react";
import type { PersonaKind } from "@/types/graph";

const KIND_LABEL: Record<PersonaKind, string> = {
  administrator: "Administrator",
  case_manager: "Case manager",
  special_ed_teacher: "Sped teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Service provider",
  evaluator: "Evaluator",
  family: "Family",
};

type Option = { personId: string; displayName: string; kind: PersonaKind };

export function PersonaSwitcher({
  current,
  options,
}: {
  current: { personId: string; displayName: string; kind: PersonaKind };
  options: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const grouped = options.reduce<Record<PersonaKind, Option[]>>(
    (acc, opt) => {
      (acc[opt.kind] ??= []).push(opt);
      return acc;
    },
    {} as Record<PersonaKind, Option[]>,
  );

  function switchTo(personId: string) {
    setOpen(false);
    startTransition(async () => {
      await fetch("/api/persona", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ personId }),
      });
      router.refresh();
    });
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        disabled={pending}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-left hover:bg-bg-surface-muted focus:outline-none focus:ring-2 focus:ring-ring-focus disabled:opacity-50"
        aria-label="Switch persona"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-fg-default">
            {current.displayName}
          </span>
          <span className="block truncate text-label text-fg-muted">
            {KIND_LABEL[current.kind]}
          </span>
        </span>
        <ChevronsUpDownIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-label uppercase tracking-wide text-fg-subtle">
            Switch persona
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {(
          [
            "administrator",
            "case_manager",
            "special_ed_teacher",
            "gen_ed_teacher",
            "related_service_provider",
            "evaluator",
            "family",
          ] as PersonaKind[]
        ).map((kind) =>
          grouped[kind]?.length ? (
            <DropdownMenuGroup key={kind}>
              <DropdownMenuLabel className="text-label text-fg-muted">
                {KIND_LABEL[kind]}
              </DropdownMenuLabel>
              {grouped[kind].map((opt) => (
                <DropdownMenuItem
                  key={opt.personId}
                  onClick={() => switchTo(opt.personId)}
                  className="cursor-pointer"
                  data-current={opt.personId === current.personId || undefined}
                >
                  <span className="truncate">{opt.displayName}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ) : null,
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
