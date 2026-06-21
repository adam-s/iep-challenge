"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function FamilyError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[family-route]", error);
  }, [error]);

  return (
    <div className="flex min-h-[50svh] flex-col items-start justify-center gap-4 py-8">
      <h2 className="text-title font-heading text-fg-default">
        We can&rsquo;t load this right now.
      </h2>
      <p className="text-body text-fg-muted">
        Something went wrong on our side. The school has been notified. You can
        try again in a moment, or return to your home page.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={() => unstable_retry()}>Try again</Button>
        <Link
          href="/family"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Go to home
        </Link>
      </div>
    </div>
  );
}
