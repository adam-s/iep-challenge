"use client";

// The quiet "use a password instead" alternate on the sign-in form. Magic-link
// is the primary path, so this stays collapsed until asked for. Lives in its
// own client file to keep the sign-in page a clean Server Component.

import { ChevronDown, Lock } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordAlternate() {
  return (
    <Collapsible className="group/pw rounded-lg border border-border">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between px-3 py-2 text-body text-foreground"
        >
          Use a password instead
          <ChevronDown
            className="size-4 text-muted-foreground transition-transform group-data-[state=open]/pw:rotate-180"
            strokeWidth={1.75}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t border-border px-3 py-3">
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
            />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="h-9 pl-8"
            />
          </div>
        </div>
        <Button type="submit" variant="secondary" className="w-full">
          Sign in
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}
