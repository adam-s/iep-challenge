"use client";

import type { Goal, Student } from "@/lib/db/queries";
import type { ReportCell } from "@/lib/reports/types";

/**
 * Cell catalog + per-kind Preview/Configure UIs for the report
 * builder. Each catalog entry is small enough to inline; if any cell
 * grows to its own file later, the registry pattern stays the same.
 */

type CellCatalogEntry = {
  kind: ReportCell["kind"];
  label: string;
  description: string;
  makeDefault: () => ReportCell;
};

export const CELL_CATALOG: CellCatalogEntry[] = [
  {
    kind: "student-header",
    label: "Student header",
    description: "Name · grade · DOB · reporting period.",
    makeDefault: () => ({
      kind: "student-header",
      id: "",
      binding: { studentId: "@param" },
    }),
  },
  {
    kind: "goal-trajectory",
    label: "Goal trajectory",
    description: "Chart with phase bands + trend line + criterion.",
    makeDefault: () => ({
      kind: "goal-trajectory",
      id: "",
      binding: { goalId: "@param" },
    }),
  },
  {
    kind: "captures-table",
    label: "Captures table",
    description: "Date / score / captured-by, most recent first.",
    makeDefault: () => ({
      kind: "captures-table",
      id: "",
      binding: { goalId: "@param", limit: 24 },
    }),
  },
  {
    kind: "narrative-block",
    label: "Narrative text",
    description: "Plain-language paragraph. No data binding.",
    makeDefault: () => ({
      kind: "narrative-block",
      id: "",
      binding: { text: "Add narrative text here." },
    }),
  },
  {
    kind: "signature-line",
    label: "Signature line",
    description: "Role label + signature rule + date field.",
    makeDefault: () => ({
      kind: "signature-line",
      id: "",
      binding: { role: "teacher" },
    }),
  },
  {
    kind: "page-break",
    label: "Page break",
    description: "Force next cell to start on a new page.",
    makeDefault: () => ({ kind: "page-break", id: "" }),
  },
];

// ---- preview (in the canvas) -----------------------------------------

export function CellPreview({ cell }: { cell: ReportCell }) {
  switch (cell.kind) {
    case "student-header":
      return (
        <PreviewBox>
          <PreviewLine size="lg">{describeStudent(cell.binding.studentId)}</PreviewLine>
          <PreviewLine muted>Grade · DOB · Reporting period</PreviewLine>
        </PreviewBox>
      );
    case "goal-trajectory":
      return (
        <PreviewBox>
          <PreviewLine size="md">
            Chart for {describeGoal(cell.binding.goalId)}
          </PreviewLine>
          <PreviewChartGlyph />
        </PreviewBox>
      );
    case "captures-table":
      return (
        <PreviewBox>
          <PreviewLine muted>
            Captures table · {describeGoal(cell.binding.goalId)} · limit{" "}
            {cell.binding.limit ?? "all"}
          </PreviewLine>
        </PreviewBox>
      );
    case "narrative-block":
      return (
        <PreviewBox>
          <PreviewLine size="md">{cell.binding.text}</PreviewLine>
        </PreviewBox>
      );
    case "signature-line":
      return (
        <PreviewBox>
          <PreviewLine muted>{titleCase(cell.binding.role)} signature</PreviewLine>
          <div
            style={{
              height: 1,
              background: "var(--color-ink)",
              width: "60%",
              marginTop: 18,
            }}
          />
        </PreviewBox>
      );
    case "page-break":
      return (
        <PreviewBox>
          <PreviewLine muted>Page break</PreviewLine>
        </PreviewBox>
      );
  }
}

function PreviewBox({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        padding: "12px 14px",
        background: "var(--color-canvas)",
        border: "1px dashed var(--color-hairline)",
        borderRadius: 6,
      }}
    >
      {children}
    </div>
  );
}

function PreviewLine({
  children,
  size = "md",
  muted,
}: {
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  muted?: boolean;
}) {
  return (
    <div
      style={{
        fontSize: size === "lg" ? 16 : size === "sm" ? 11 : 13,
        fontWeight: size === "lg" ? 600 : 500,
        color: muted ? "var(--color-muted)" : "var(--color-ink)",
        lineHeight: 1.4,
      }}
    >
      {children}
    </div>
  );
}

function PreviewChartGlyph() {
  return (
    <svg
      viewBox="0 0 120 30"
      style={{ width: "100%", height: 30, marginTop: 6 }}
      preserveAspectRatio="none"
    >
      <polyline
        points="0,24 20,16 40,20 60,10 80,12 100,6 120,8"
        fill="none"
        stroke="var(--color-data)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function describeStudent(value: string): string {
  if (value === "@param") return "Student from URL";
  return value || "(no student)";
}

function describeGoal(value: string): string {
  if (value === "@param") return "Goal from URL";
  if (value === "@goals") return "All active goals (fan-out)";
  return value || "(no goal)";
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---- configure (right panel) ----------------------------------------

export function CellConfigure({
  cell,
  students,
  goals,
  onChange,
}: {
  cell: ReportCell;
  students: Student[];
  goals: Goal[];
  onChange: (patch: Partial<ReportCell>) => void;
}) {
  // Binding shape varies per cell kind; the cast is contained inside
  // this dispatcher and TS narrows correctly at each call site below.
  const set = (binding: unknown) =>
    onChange({ binding } as unknown as Partial<ReportCell>);

  switch (cell.kind) {
    case "student-header": {
      const v = cell.binding.studentId;
      return (
        <FieldGroup>
          <Field label="Student">
            <Select
              value={v}
              onChange={(value) => set({ studentId: value })}
              options={[
                { value: "@param", label: "From URL parameter (recommended)" },
                ...students.map((s) => ({
                  value: s.id,
                  label: `${s.lastName}, ${s.firstName}`,
                })),
              ]}
            />
            <Hint>
              Use <code>@param</code> so the same template renders for any
              student passed via the URL.
            </Hint>
          </Field>
        </FieldGroup>
      );
    }
    case "goal-trajectory":
    case "captures-table": {
      const v = cell.binding.goalId;
      return (
        <FieldGroup>
          <Field label="Goal">
            <Select
              value={v}
              onChange={(value) => set({ ...cell.binding, goalId: value })}
              options={[
                { value: "@param", label: "From URL parameter (single goal)" },
                { value: "@goals", label: "All active goals (fan out per goal)" },
                ...goals.map((g) => ({
                  value: g.id,
                  label: g.nickname?.trim() || g.name.slice(0, 60),
                })),
              ]}
            />
            <Hint>
              <code>@param</code> = one goal from the URL.{" "}
              <code>@goals</code> = render once per active goal of the
              student.
            </Hint>
          </Field>
          {cell.kind === "captures-table" ? (
            <Field label="Row limit">
              <input
                type="number"
                min={1}
                max={200}
                value={cell.binding.limit ?? 24}
                onChange={(e) =>
                  set({
                    ...cell.binding,
                    limit: Number(e.target.value) || 24,
                  })
                }
                style={inputStyle}
              />
              <Hint>Most recent N captures within the reporting period.</Hint>
            </Field>
          ) : null}
        </FieldGroup>
      );
    }
    case "narrative-block":
      return (
        <FieldGroup>
          <Field label="Text">
            <textarea
              value={cell.binding.text}
              onChange={(e) => set({ text: e.target.value })}
              rows={6}
              style={{ ...inputStyle, resize: "vertical" }}
            />
            <Hint>Plain text. Renders as a paragraph in the report.</Hint>
          </Field>
        </FieldGroup>
      );
    case "signature-line":
      return (
        <FieldGroup>
          <Field label="Role label">
            <Select
              value={cell.binding.role}
              onChange={(value) => set({ role: value })}
              options={[
                { value: "parent", label: "Parent" },
                { value: "teacher", label: "Teacher" },
                { value: "evaluator", label: "Evaluator" },
                { value: "lea", label: "LEA representative" },
              ]}
            />
            <Hint>Renders as <code>{titleCase(cell.binding.role)} signature</code>.</Hint>
          </Field>
        </FieldGroup>
      );
    case "page-break":
      return (
        <p style={{ fontSize: 13, color: "var(--color-muted)" }}>
          Forces the next cell to start on a new page. No configuration.
        </p>
      );
  }
}

// ---- small form primitives ------------------------------------------

function FieldGroup({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>{children}</div>;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span
        style={{
          fontSize: 11,
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: 0.8,
          color: "var(--color-muted)",
        }}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontSize: 11, color: "var(--color-muted)", marginTop: 2 }}>
      {children}
    </span>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={inputStyle}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  fontSize: 14,
  color: "var(--color-ink)",
  background: "#fff",
  border: "1px solid var(--color-hairline)",
  borderRadius: 6,
  outline: "none",
};
