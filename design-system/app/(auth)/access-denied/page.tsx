// Access denied — a reasoned, non-punitive denial. It explains WHY access is
// closed (not on this student's team) and exactly which relationships open it,
// then offers a clear request-access path. Calm, person-first; no alarm-red
// wall. SSR-clean.

import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";

const RELATIONSHIPS = [
  "Case manager",
  "Service provider",
  "Evaluator",
  "Family member",
  "Administrator",
  "General-education teacher",
] as const;

export default function AccessDeniedPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-status-overdue-surface text-status-overdue-fg">
          <ShieldOff className="size-6" strokeWidth={1.5} />
        </span>

        <Heading variant="page" className="mt-6">
          Not your room — not yet.
        </Heading>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">
          You can’t see this because you’re not on this student’s team yet.
          Access opens once one of these relationships is on file:
        </p>

        <ul className="mx-auto mt-4 grid max-w-xs grid-cols-2 gap-x-6 gap-y-1.5 text-left text-label text-foreground">
          {RELATIONSHIPS.map((r) => (
            <li key={r} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-1.5 shrink-0 rounded-full bg-primary"
              />
              {r}
            </li>
          ))}
        </ul>

        <p className="mt-4 text-label text-muted-foreground">
          If you should be on the team and aren’t, your district coordinator can
          add you.
        </p>

        <div className="mt-6 flex items-center justify-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/">Back to your work</Link>
          </Button>
          <Button size="sm">Request access</Button>
        </div>
      </div>
    </div>
  );
}
