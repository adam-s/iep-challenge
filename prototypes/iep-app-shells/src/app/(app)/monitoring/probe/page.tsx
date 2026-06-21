// Probe workspace — the moment of measurement. This is the surface a
// teacher actually sits in for the ~60 seconds it takes to run a
// curriculum-based fluency probe or rate behavior on a DBR slip. Big
// timer. Big counter. Clear target. One column. No chrome.
//
// Translated from Dalfin's idea that a "live" measurement deserves its
// own surface — but tuned for the educator's instrument: discrete probes
// at scheduled cadences, not continuous monitoring.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleCheck,
  Minus,
  Pause,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { probesForStudent, getMonitor } from "@/lib/sample-data";

export default function ProbeWorkspacePage() {
  const student = getMonitor("alex-r")!;
  const probe = probesForStudent("alex-r")[0]; // CBM-R · oral reading fluency
  const targetWcpm = 75;
  const elapsedSeconds = 47;
  const wordsRead = 64;
  const errors = 4;

  return (
    <div
      className="min-h-[calc(100vh-3.5rem)] px-6 py-10"
      style={{ background: "#f9f9fb" }}
    >
      <div className="mx-auto max-w-2xl">
        {/* Corridor — back, who, what */}
        <header className="flex items-center justify-between text-xs" style={{ color: "var(--shell-muted)" }}>
          <Link
            href={`/monitoring/${student.studentId}`}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft size={11} strokeWidth={1.75} />
            Back to wired probes
          </Link>
          <span className="font-mono">
            {student.caseNumber} · {student.shortName} · {probe.boundGoalLabel}
          </span>
        </header>

        {/* Pavilion — the probe itself */}
        <div
          className="mt-10 rounded-2xl bg-white p-10 shadow-sm"
          style={{ border: "1px solid var(--shell-hairline)" }}
        >
          {/* Probe ID strip */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <div
                className="text-[10px] font-medium uppercase tracking-[0.16em]"
                style={{ color: "var(--shell-accent)" }}
              >
                Live probe · {probe.vendor}
              </div>
              <h1
                className="mt-1 font-semibold tracking-tight"
                style={{ fontSize: 24, color: "var(--shell-ink)" }}
              >
                {probe.name}
              </h1>
            </div>
            <button
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              Passage L3-W14
              <ChevronDown size={11} strokeWidth={1.75} />
            </button>
          </div>

          {/* Timer + counter — the two big numerals */}
          <div className="mt-10 grid grid-cols-2 gap-6">
            <BigDial
              label="Elapsed"
              value={
                <span className="font-mono tabular-nums" style={{ letterSpacing: -2 }}>
                  {String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}
                  <span style={{ color: "var(--shell-muted)" }}>:</span>
                  {String(elapsedSeconds % 60).padStart(2, "0")}
                </span>
              }
              footnote="of 1:00 · 13 seconds left"
              icon={<Timer size={14} strokeWidth={1.75} />}
              accent
            />
            <BigDial
              label="Words read"
              value={
                <span className="font-mono tabular-nums" style={{ letterSpacing: -2 }}>
                  {wordsRead}
                </span>
              }
              footnote={
                <span>
                  <span className="font-mono" style={{ color: "#a4423a" }}>
                    −{errors}
                  </span>{" "}
                  errors · projected{" "}
                  <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
                    {Math.round((wordsRead - errors) * (60 / elapsedSeconds))}
                  </span>{" "}
                  WCPM
                </span>
              }
              icon={<CircleCheck size={14} strokeWidth={1.75} />}
            />
          </div>

          {/* Aim-line ribbon */}
          <div
            className="mt-8 rounded-lg border p-4"
            style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <div
                  className="text-[10px] font-medium uppercase tracking-[0.14em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Aim for today
                </div>
                <div
                  className="mt-1 font-mono text-xl font-medium tabular-nums"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {targetWcpm}{" "}
                  <span className="text-sm" style={{ color: "var(--shell-muted)" }}>
                    WCPM
                  </span>
                </div>
              </div>
              <div className="text-right text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                On pace this would be the third probe at or above aim. <br />
                The aim line was raised from 70 in week 9.
              </div>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full" style={{ background: "#e7e7ec" }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, ((wordsRead - errors) / targetWcpm) * 100)}%`,
                  background: "var(--shell-accent)",
                }}
              />
            </div>
          </div>

          {/* Tally + notes */}
          <div className="mt-8 grid grid-cols-2 gap-4">
            <Stepper label="Add word" Plus={Plus} Minus={Minus} accent />
            <Stepper label="Mark error" Plus={Plus} Minus={Minus} />
          </div>
          <label className="mt-6 block">
            <span className="mb-1 inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--shell-ink)" }}>
              <Pencil size={11} strokeWidth={1.75} />
              Quick note — examiner only
            </span>
            <textarea
              rows={3}
              defaultValue="Slowed on the dialogue paragraph; self-corrected twice."
              className="block w-full resize-none rounded-md border bg-white px-3 py-2 text-sm outline-none"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            />
          </label>

          {/* Action row */}
          <div
            className="mt-8 flex items-center justify-between gap-3 pt-6"
            style={{ borderTop: "1px solid var(--shell-hairline)" }}
          >
            <button
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <Trash2 size={12} strokeWidth={1.75} />
              Discard
            </button>
            <div className="flex items-center gap-2">
              <button
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
                style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
              >
                <Pause size={12} strokeWidth={1.75} />
                Pause
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium text-white"
                style={{ background: "var(--shell-accent)" }}
              >
                <Save size={12} strokeWidth={2} />
                Save data point
                <ArrowRight size={12} strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>

        {/* Path forward — what runs next */}
        <div
          className="mt-6 flex items-center gap-3 rounded-lg border bg-white px-4 py-3 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
        >
          <Sparkles size={12} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
          <span>
            <span style={{ color: "var(--shell-ink)" }}>Up next:</span> DBR · on-task (period 5) ·{" "}
            <span className="font-mono">2 minutes</span> · auto-fills from the seat chart.
          </span>
          <span className="ml-auto" />
          <Link
            href={`/monitoring/${student.studentId}`}
            className="inline-flex items-center gap-1 font-medium"
            style={{ color: "var(--shell-accent)" }}
          >
            Skip to detail <ArrowRight size={11} strokeWidth={2} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function BigDial({
  label,
  value,
  footnote,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  footnote: React.ReactNode;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className="rounded-xl border bg-white p-5"
      style={{
        borderColor: accent ? "rgba(94,106,210,0.32)" : "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <div
        className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: accent ? "var(--shell-accent)" : "var(--shell-muted)" }}
      >
        {icon}
        {label}
      </div>
      <div
        className="mt-2 text-[44px] font-semibold leading-none"
        style={{ color: "var(--shell-ink)" }}
      >
        {value}
      </div>
      <div className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--shell-muted)" }}>
        {footnote}
      </div>
    </div>
  );
}

function Stepper({
  label,
  Plus,
  Minus,
  accent,
}: {
  label: string;
  Plus: typeof Pencil;
  Minus: typeof Pencil;
  accent?: boolean;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-md border bg-white px-3 py-2"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span className="text-sm" style={{ color: "var(--shell-ink)" }}>
        {label}
      </span>
      <div className="flex items-center gap-1">
        <button
          className="rounded-md border px-1.5 py-1"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
          aria-label="decrement"
        >
          <Minus size={11} strokeWidth={2} />
        </button>
        <button
          className="rounded-md px-2 py-1 text-white"
          style={{ background: accent ? "var(--shell-accent)" : "var(--shell-ink)" }}
          aria-label="increment"
        >
          <Plus size={11} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
