"use client";
// One-tap PDF download for the captured Texas SPED Support form.
//
// Posts to /api/exports/texas-form, gets back an application/pdf stream,
// triggers a save via a transient <a download>. Three scopes:
//   - "interaction": one captured session
//   - "goal":        all sessions for one goal (date range optional)
//   - "student":     packet of every goal's filled form for the student
//
// No client-side PDF library required — server does all the work.

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type TexasFormScope = "interaction" | "goal" | "student";

export type TexasFormDownloadProps = {
  scope: TexasFormScope;
  id: string;
  /** Optional date filter — only used for `goal` and `student` scopes. */
  range?: { from?: string; to?: string };
  /** Visible label for "button" appearance. Omit to render an icon-only button. */
  label?: string;
  disabled?: boolean;
  className?: string;
  /** Optional aria-label override. Defaults to a scope-aware string. */
  ariaLabel?: string;
};

const DEFAULT_ARIA_LABEL: Record<TexasFormScope, string> = {
  interaction: "Download Texas form for this session",
  goal: "Download Texas form for this goal",
  student: "Download Texas form packet for this student",
};

export function TexasFormDownload({
  scope,
  id,
  range,
  label,
  disabled,
  className,
  ariaLabel,
}: TexasFormDownloadProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    if (busy || disabled) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/exports/texas-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, id, range }),
      });
      if (!res.ok) {
        // Try to surface a useful message; fall back to status text.
        let msg = res.statusText;
        try {
          const body = await res.json();
          if (body?.error) msg = body.error;
        } catch {
          // ignore — non-JSON response
        }
        throw new Error(msg || "export_failed");
      }
      const blob = await res.blob();
      const filename = parseFilename(res.headers.get("Content-Disposition")) ||
        `texas-form-${scope}-${id.slice(0, 8)}.pdf`;
      triggerDownload(blob, filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : "export_failed");
    } finally {
      setBusy(false);
    }
  }

  const a11y = ariaLabel ?? DEFAULT_ARIA_LABEL[scope];

  return (
    <Button
      variant={label ? "outline" : "ghost"}
      size={label ? "sm" : "icon-sm"}
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={a11y}
      title={error ? `${a11y} (last try: ${error})` : a11y}
      className={className}
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <FileDown className="size-4" />
      )}
      {label}
    </Button>
  );
}

function parseFilename(disposition: string | null): string | null {
  if (!disposition) return null;
  const m = disposition.match(/filename="?([^";]+)"?/i);
  return m ? m[1] : null;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer revoke so Safari can hand the blob off to the OS file dialog.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
