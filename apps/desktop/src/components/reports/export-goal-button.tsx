"use client";

import { Printer } from "lucide-react";
import { useState } from "react";

/**
 * Per-goal "Export" button on the student detail goal card. Calls
 * the Electron IPC `report:exportPDF` exposed by preload.cjs. Falls
 * back to opening the print route in a new tab when running outside
 * Electron (e.g. dev browser).
 *
 * Filesystem-safe filename construction happens in main.cjs — this
 * component passes raw strings only.
 */
export function ExportGoalButton({
  goalId,
  goalNickname,
  studentLastName,
}: {
  goalId: string;
  goalNickname: string;
  studentLastName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const onClick = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (window.app?.exportReportPDF) {
        const result = await window.app.exportReportPDF({
          templateId: "goal-trajectory-one-pager",
          params: { goalId },
          suggestedName: `${studentLastName}_${goalNickname}`,
        });
        if (result.canceled) {
          setStatus(null);
        } else if (result.ok) {
          setStatus("Saved");
          setTimeout(() => setStatus(null), 2500);
        } else {
          setStatus("Failed");
        }
      } else {
        // Dev-browser fallback: open the print route so the user can
        // Cmd+P or inspect the rendering.
        const url = `/print/reports/goal-trajectory-one-pager?goalId=${encodeURIComponent(goalId)}`;
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      setStatus("Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      title="Export goal report as PDF"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        border: "1px solid var(--color-hairline)",
        background: "var(--color-surface)",
        color: "var(--color-ink)",
        borderRadius: 6,
        padding: "8px 12px",
        fontSize: 13,
        cursor: busy ? "wait" : "pointer",
        opacity: busy ? 0.6 : 1,
      }}
    >
      <Printer size={12} strokeWidth={1.75} />
      {status ?? (busy ? "…" : "Export")}
    </button>
  );
}
