// Sign in — a split layout: the form on the left, a calm editorial panel on the
// right (hidden on small screens). Magic-link is the primary path; password and
// district SSO are quieter alternates. Warm, contextual copy. SSR-clean: the
// "use a password instead" alternate is a Collapsible client child.

import Link from "next/link";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { PasswordAlternate } from "./password-alternate";
import { Heading } from "@/components/ui/heading";

export default function SignInPage() {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Wordmark />

          <Heading variant="page" className="mt-8">
            Welcome back.
          </Heading>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            Pick up where you left off — Alex’s yearly review is Thursday, and
            three drafts are waiting for you.
          </p>

          <form className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">School email</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@district.k12"
                  className="h-9 pl-8"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" size="lg">
              Email me a sign-in link
            </Button>

            <div className="flex items-center gap-3 py-1">
              <Separator className="flex-1" />
              <span className="text-label text-muted-foreground">or</span>
              <Separator className="flex-1" />
            </div>

            <PasswordAlternate />

            <Button type="button" variant="outline" className="w-full" size="lg">
              Continue with district sign-on
            </Button>
          </form>

          <p className="mt-8 text-label text-muted-foreground">
            Trouble signing in?{" "}
            <Link href="/access-denied" className="text-primary hover:underline">
              Ask your district admin
            </Link>
            .
          </p>
          <p className="mt-2 text-label text-muted-foreground">
            New here?{" "}
            <Link href="/sign-up" className="text-primary hover:underline">
              Request an account
            </Link>
            .
          </p>
        </div>
      </div>

      <aside className="hidden flex-col justify-end border-l border-border bg-surface-sunk p-12 lg:flex">
        <blockquote className="max-w-md text-title font-medium leading-relaxed tracking-tight text-foreground">
          “The work is the same; the room is calmer. A whole afternoon of
          drafting feels like an afternoon, not a fire drill.”
        </blockquote>
        <div className="mt-4 text-body text-muted-foreground">
          Sarah Choi · special-education teacher, Lincoln Elementary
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
