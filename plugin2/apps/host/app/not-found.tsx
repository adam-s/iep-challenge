import type { ReactNode } from "react";
import { PageShell, Text } from "@plugin/ui";

// Branded 404 — replaces the bare Next.js default ("404 | This page could
// not be found.") with a canvas-toned, on-brand surface inside the host
// shell. Rendered within the root layout, so the sidebar still frames it.
export default function NotFound(): ReactNode {
  return (
    <PageShell>
      <main
        data-component="not-found-page"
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
            fontFamily: "var(--ui-font-mono)",
            fontSize: 56,
            fontWeight: 600,
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: "var(--ui-accent)",
          }}
        >
          404
        </span>
        <Text role="prose" as="p" style={{ maxWidth: 380 }}>
          We couldn&rsquo;t find that page. It may have moved, or the link may
          be out of date.
        </Text>
        <a
          href="/"
          data-component="not-found-home"
          style={{
            color: "var(--ui-accent)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          Back to home →
        </a>
      </main>
    </PageShell>
  );
}
