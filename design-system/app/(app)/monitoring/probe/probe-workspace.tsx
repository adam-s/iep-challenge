"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Minus, Pause, Play, Plus, RotateCcw, Save, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MeterBar } from "@/components/ui/meter-bar";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

// ProbeWorkspace — the live measurement instrument. Big timer, big counters,
// a clear target. State (elapsed / words / errors / running) is local; the
// surrounding read context (student, goal, aim note) is rendered server-side by
// the page and passed in as plain props.
export function ProbeWorkspace({
  durationSeconds,
  targetWcpm,
  initialWords,
  initialErrors,
}: {
  durationSeconds: number;
  targetWcpm: number;
  initialWords: number;
  initialErrors: number;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [words, setWords] = useState(initialWords);
  const [errors, setErrors] = useState(initialErrors);
  const [saved, setSaved] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setElapsed((e) => {
        if (e + 1 >= durationSeconds) {
          setRunning(false);
          return durationSeconds;
        }
        return e + 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, durationSeconds]);

  const remaining = Math.max(0, durationSeconds - elapsed);
  const correct = Math.max(0, words - errors);
  // Project to a full minute from the words read so far.
  const projected = elapsed > 0 ? Math.round(correct * (60 / elapsed)) : correct;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");
  const aimPct = Math.min(100, Math.round((projected / targetWcpm) * 100));

  function reset() {
    setRunning(false);
    setElapsed(0);
    setWords(initialWords);
    setErrors(initialErrors);
    setSaved(false);
  }

  return (
    <div className="space-y-6">
      {/* Two big dials */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card tone="accent" className="gap-0 p-4">
          <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
            <Timer className="size-3.5" strokeWidth={2} />
            Elapsed
          </SectionLabel>
          <Num variant="hero" className="mt-2 block">
            {mm}
            <span className="text-muted-foreground">:</span>
            {ss}
          </Num>
          <div className="mt-1 text-label text-muted-foreground">
            of {String(Math.floor(durationSeconds / 60)).padStart(2, "0")}:
            {String(durationSeconds % 60).padStart(2, "0")} · {remaining}s left
          </div>
        </Card>
        <Card className="gap-0 p-4">
          <SectionLabel className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5" strokeWidth={2} />
            Words read
          </SectionLabel>
          <Num variant="hero" className="mt-2 block">
            {words}
          </Num>
          <div className="mt-1 text-label text-muted-foreground">
            <Num className="text-status-overdue-fg">−{errors}</Num> errors · projected{" "}
            <Num className="text-foreground">{projected}</Num> WCPM
          </div>
        </Card>
      </div>

      {/* Aim ribbon */}
      <div className="rounded-lg border border-border bg-surface-sunk p-4">
        <div className="flex items-baseline justify-between gap-3">
          <SectionLabel>
            Aim for today
          </SectionLabel>
          <Num variant="stat">
            {targetWcpm} <span className="text-label text-muted-foreground">WCPM</span>
          </Num>
        </div>
        <MeterBar value={projected} max={targetWcpm} className="mt-3" />
        <div className="mt-1.5 text-right text-micro text-muted-foreground"><Num className="text-micro text-muted-foreground">{aimPct}%</Num> of aim</div>
      </div>

      {/* Tally steppers */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stepper label="Add word" tone="primary" onDec={() => setWords((w) => Math.max(0, w - 1))} onInc={() => setWords((w) => w + 1)} />
        <Stepper label="Mark error" tone="overdue" onDec={() => setErrors((e) => Math.max(0, e - 1))} onInc={() => setErrors((e) => e + 1)} />
      </div>

      {/* Transport */}
      <div className="flex flex-col gap-3 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between">
        <Button variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="size-3.5" strokeWidth={2} />
          Reset
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setRunning((r) => !r)}>
            {running ? (
              <>
                <Pause className="size-3.5" strokeWidth={2} />
                Pause
              </>
            ) : (
              <>
                <Play className="size-3.5" strokeWidth={2} />
                {elapsed > 0 ? "Resume" : "Start"}
              </>
            )}
          </Button>
          <Button size="sm" className="w-full lg:w-auto" onClick={() => setSaved(true)}>
            <Save className="size-3.5" strokeWidth={2} />
            {saved ? "Saved" : "Save data point"}
          </Button>
        </div>
      </div>

      {saved ? (
        <div className="flex items-center gap-2 rounded-lg border border-status-ok-border bg-status-ok-surface px-4 py-2 text-status-ok-fg">
          <CheckCircle2 className="size-4" strokeWidth={2} />
          <span className="text-label">
            Data point saved · <Num>{projected} WCPM</Num> wired to the plan.
          </span>
        </div>
      ) : null}
    </div>
  );
}

function Stepper({
  label,
  tone,
  onInc,
  onDec,
}: {
  label: string;
  tone: "primary" | "overdue";
  onInc: () => void;
  onDec: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2">
      <span className="text-body text-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="icon-xs" aria-label={`Decrement ${label}`} onClick={onDec}>
          <Minus className="size-3" strokeWidth={2} />
        </Button>
        <Button
          size="icon-xs"
          aria-label={`Increment ${label}`}
          onClick={onInc}
          className={cn(tone === "overdue" && "bg-status-overdue text-primary-foreground hover:bg-status-overdue/90")}
        >
          <Plus className="size-3" strokeWidth={2} />
        </Button>
      </div>
    </div>
  );
}
