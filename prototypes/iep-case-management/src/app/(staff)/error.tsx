"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function StaffError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[staff-route]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60svh] w-full max-w-[40rem] flex-col items-start justify-center gap-4 px-6 py-12">
      <h2 className="text-title font-heading text-fg-default">
        We couldn&rsquo;t load this page.
      </h2>
      <p className="text-body text-fg-muted">
        The error has been logged. Try again, or return to the home page.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => unstable_retry()}>Try again</Button>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          Go home
        </Link>
      </div>
      {error.digest ? (
        <p className="text-micro text-fg-muted">Reference: {error.digest}</p>
      ) : null}
    </div>
  );
}
