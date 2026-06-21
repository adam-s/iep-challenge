"use client";

import type { ReactNode } from "react";
import { Button, Text } from "@plugin/ui";

// Branded route error boundary — replaces the unstyled framework error with
// an on-brand recovery surface. Rendered inside the root layout (sidebar
// frames it). Avoids PageShell to stay safely client-only; a plain centered
// main is enough for a recovery message. We never surface error.message to
// the user (it can leak internals) — just a generic recovery prompt.
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): ReactNode {
  return (
    <main
      data-component="error-page"
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        padding: "72px 24px",
        textAlign: "center",
        minHeight: "60vh",
      }}
    >
      <span
        style={{
          fontSize: 22,
          fontWeight: 600,
          lineHeight: 1.3,
          color: "var(--ui-ink)",
        }}
      >
        Something went wrong
      </span>
      <Text role="prose" as="p" style={{ maxWidth: 380 }}>
        This page hit an unexpected error. You can try again, or head back
        home.
      </Text>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <Button
          variant="primary"
          onClick={() => reset()}
          data-component="error-retry"
        >
          Try again
        </Button>
        <a
          href="/"
          data-component="error-home"
          style={{
            color: "var(--ui-accent)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          Back to home →
        </a>
      </div>
    </main>
  );
}
