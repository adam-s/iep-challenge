"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PersonaKind } from "@/types/graph";

const KIND_LABELS: Record<PersonaKind, string> = {
  administrator: "District admin",
  case_manager: "Case manager",
  teacher: "Teacher",
  specialist: "Specialist",
  guardian: "Guardian",
  auditor: "Auditor",
};

export interface PersonaOption {
  personId: string;
  displayName: string;
  kind: PersonaKind;
}

export function PersonaSwitcher({
  current,
  options,
}: {
  current: { personId: string; displayName: string; kind: PersonaKind };
  options: PersonaOption[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, startTransition] = useTransition();

  const onChange = (personId: string | null) => {
    if (!personId) return;
    startTransition(async () => {
      await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId }),
      });
      // Wipe client-side query cache so persona-scoped data from the prior
      // persona cannot leak into this session, then re-render server components.
      queryClient.clear();
      router.refresh();
    });
  };

  // Group options by kind for the dropdown.
  const grouped = new Map<PersonaKind, PersonaOption[]>();
  for (const o of options) {
    grouped.set(o.kind, [...(grouped.get(o.kind) ?? []), o]);
  }
  const order: PersonaKind[] = [
    "administrator",
    "case_manager",
    "teacher",
    "specialist",
    "guardian",
    "auditor",
  ];

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">
        Acting as
      </span>
      <Select value={current.personId} onValueChange={onChange}>
        <SelectTrigger
          className="h-9 min-w-56"
          disabled={pending}
          aria-label="Switch acting persona"
        >
          <SelectValue>
            <span className="font-medium">{current.displayName}</span>
            <span className="ml-2 text-xs text-muted-foreground">
              {KIND_LABELS[current.kind]}
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {order
            .filter((k) => grouped.has(k))
            .map((k) => (
              <SelectGroup key={k}>
                <SelectLabel>{KIND_LABELS[k]}</SelectLabel>
                {grouped.get(k)!.map((o) => (
                  <SelectItem key={o.personId} value={o.personId}>
                    {o.displayName}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
        </SelectContent>
      </Select>
    </div>
  );
}
