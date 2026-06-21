"use client";

import { ChevronDown, Printer } from "lucide-react";
import { useState } from "react";

type TemplateChoice = {
  templateId: string;
  label: string;
  description: string;
};

const STUDENT_TEMPLATES: TemplateChoice[] = [
  {
    templateId: "iep-progress-report",
    label: "IEP progress report",
    description: "All active goals · clinical detail · parent + teacher signature",
  },
  {
    templateId: "parent-summary",
    label: "Parent summary",
    description: "Narrative format · share-home tone · parent signature",
  },
];

/**
 * Top-of-page student trigger: opens a small menu of student-scoped
 * report templates. Each entry calls the Electron IPC the same way
 * `<ExportGoalButton>` does, just with a different `templateId` and a
 * `studentId` param (vs per-goal `goalId`).
 */
export function ExportStudentButton({
  studentId,
  studentLastName,
  studentFirstName,
}: {
  studentId: string;
  studentLastName: string;
  studentFirstName: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const onPick = async (t: TemplateChoice) => {
    setBusy(t.templateId);
    setOpen(false);
    try {
      const suggestedName = `${studentLastName}_${studentFirstName}_${t.templateId}`;
      if (window.app?.exportReportPDF) {
        await window.app.exportReportPDF({
          templateId: t.templateId,
          params: { studentId },
          suggestedName,
        });
      } else {
        window.open(
          `/print/reports/${t.templateId}?studentId=${encodeURIComponent(studentId)}`,
          "_blank",
          "noopener,noreferrer",
        );
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
        style={{
          borderColor: "var(--color-hairline)",
          color: "var(--color-ink)",
          opacity: busy !== null ? 0.6 : 1,
        }}
      >
        <Printer size={13} strokeWidth={1.75} />
        {busy ? "Generating…" : "Export report"}
        <ChevronDown size={11} strokeWidth={1.75} />
      </button>
      {open ? (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            right: 0,
            zIndex: 20,
            minWidth: 280,
            background: "var(--color-surface)",
            border: "1px solid var(--color-hairline)",
            borderRadius: 8,
            boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
            padding: 4,
          }}
        >
          {STUDENT_TEMPLATES.map((t) => (
            <button
              key={t.templateId}
              type="button"
              onClick={() => onPick(t)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                background: "transparent",
                border: "none",
                borderRadius: 6,
                padding: "8px 10px",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--color-canvas)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: "var(--color-ink)",
                }}
              >
                {t.label}
              </div>
              <div
                style={{ fontSize: 11, color: "var(--color-muted)", marginTop: 2 }}
              >
                {t.description}
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
