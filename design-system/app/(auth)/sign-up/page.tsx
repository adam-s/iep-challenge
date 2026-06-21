// Sign up — requesting access, not self-serve account creation: the district
// admin confirms the invite. Shares the split shell with sign-in (form left,
// a calm editorial panel right, hidden on small screens) so the two auth-action
// pages read as one family. SSR-clean Server Component; the form is a plain POST.

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Heading } from "@/components/ui/heading";

const FIELDS = [
  {
    id: "name",
    label: "Your name",
    type: "text",
    autoComplete: "name",
    placeholder: "Elena Rivera",
  },
  {
    id: "email",
    label: "School email",
    type: "email",
    autoComplete: "email",
    placeholder: "you@district.k12",
  },
  {
    id: "school",
    label: "School or district",
    type: "text",
    autoComplete: "organization",
    placeholder: "Lincoln Elementary",
  },
] as const;

const PERKS = [
  "Every plan, notice, and consent in one place",
  "Deadlines that surface before they're late",
  "A family-language view, written for you, not at you",
];

export default function SignUpPage() {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Wordmark />

          <Heading variant="page" className="mt-8">
            Request an account.
          </Heading>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            Two minutes. Your district admin confirms the invite, then we email you
            a sign-in link — no password to remember.
          </p>

          <form className="mt-8 space-y-4">
            {FIELDS.map((f) => (
              <div key={f.id} className="space-y-1.5">
                <Label htmlFor={f.id}>{f.label}</Label>
                <Input
                  id={f.id}
                  name={f.id}
                  type={f.type}
                  autoComplete={f.autoComplete}
                  placeholder={f.placeholder}
                  className="h-9"
                />
              </div>
            ))}

            <Button type="submit" className="w-full" size="lg">
              Request access
            </Button>
          </form>

          <p className="mt-8 text-label text-muted-foreground">
            Already invited?{" "}
            <Link href="/sign-in" className="text-primary hover:underline">
              Sign in
            </Link>
            .
          </p>
        </div>
      </div>

      <aside className="hidden flex-col justify-end border-l border-border bg-surface-sunk p-12 lg:flex">
        <div className="max-w-md">
          <div className="text-title font-medium tracking-tight text-foreground">
            One workspace for the whole team around a student.
          </div>
          <ul className="mt-6 space-y-3">
            {PERKS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-body text-muted-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Wordmark() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-body font-semibold tracking-tight text-foreground"
    >
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-md bg-primary text-micro font-medium tracking-wider text-primary-foreground"
      >
        IEP
      </span>
      Plan workspace
    </Link>
  );
}
