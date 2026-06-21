"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { cn } from "@/lib/utils";
import { PERSONA_ORDER, PERSONAS, type PersonaKind } from "@/lib/personas";
import { setViewerPersona } from "@/lib/persona-actions";

// The topbar viewer switcher. Picking a persona writes the cookie (server action)
// and refreshes, so affordances and persona-aware copy re-render app-wide — the
// interactive demo of the rights model. Replaces the static "AR" avatar chip.
export function PersonaSwitcher({ active }: { active: PersonaKind }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const current = PERSONAS[active];

  function choose(kind: PersonaKind) {
    if (kind === active) return;
    startTransition(async () => {
      await setViewerPersona(kind);
      router.refresh();
    });
  }

  return (
    // modal={false}: a topbar menu must not lock page scroll. The default modal
    // mode applies RemoveScroll (body overflow:hidden + scrollbar removed), and
    // the scrollbar-width compensation reflows the full-width sticky topbar and
    // sidebar — the "div gets wider / scrollbar disappears" shift on open.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-2 rounded-md py-1 pl-1 pr-1.5 text-left transition-colors hover:bg-muted",
          pending && "opacity-60",
        )}
      >
        <InitialsAvatar initials={current.initials} size="sm" />
        <div className="hidden leading-tight md:block">
          <div className="text-label"><PersonName>{current.name}</PersonName></div>
          <div className="text-micro text-muted-foreground">{current.role}</div>
        </div>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>View the app as…</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {PERSONA_ORDER.map((kind) => {
          const p = PERSONAS[kind];
          const isActive = kind === active;
          return (
            <DropdownMenuItem
              key={kind}
              onSelect={() => choose(kind)}
              className="gap-2.5"
            >
              <InitialsAvatar initials={p.initials} size="sm" muted={!isActive} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-body text-foreground">{p.name}</div>
                <div className="truncate text-label text-muted-foreground">{p.role}</div>
              </div>
              {isActive ? (
                <Check className="size-4 shrink-0 text-primary" strokeWidth={2} />
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
