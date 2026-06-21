"use client";

import { cn } from "@/lib/utils";
import type { Student } from "./types";

export function StudentPicker({
  students,
  selectedId,
  onSelect,
}: {
  students: Student[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        1. Student
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {students.map((s) => {
          const active = s.id === selectedId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              className={cn(
                "rounded-lg border px-3 py-3 text-left text-sm transition",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-muted",
              )}
            >
              <div className="font-medium">
                {s.preferredName ?? s.legalName}
              </div>
              {s.gradeLevel ? (
                <div className="text-xs opacity-70">Grade {s.gradeLevel}</div>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
