"use client";

import * as React from "react";
import { Circle, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

const SEED = `— Sarah opens with the running record. Level N → P.
— Lena: comprehension has caught up; suggests raising the fluency aim.
— Marcus: Alex is volunteering to read aloud in general education.

DECISIONS
  • Fluency aim moves to 70 wpm by end of year.
  • Service minutes unchanged (240/wk).
  • Schedule a mid-year progress check.`;

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function FocusCanvas() {
  const [elapsed, setElapsed] = React.useState(1458); // 24:18, picks up mid-meeting
  const [recording, setRecording] = React.useState(true);

  React.useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  return (
    <div className="px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <Card className="gap-0 p-8 shadow-sm md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <SectionLabel tone="accent">
                Meeting · annual review
              </SectionLabel>
              <Heading variant="page" className="mt-1">
                Alex Rivera
              </Heading>
              <p className="mt-1 text-body text-muted-foreground">
                Thursday, May 14 · 3:30 pm
              </p>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-label",
                recording
                  ? "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg"
                  : "border-border bg-muted text-muted-foreground",
              )}
            >
              <Circle
                className={cn(
                  "size-2",
                  recording ? "fill-status-overdue text-status-overdue" : "",
                )}
                strokeWidth={0}
              />
              <Num>{formatClock(elapsed)}</Num>
            </span>
          </div>

          <p className="mt-4 max-w-prose text-body leading-relaxed text-muted-foreground">
            One screen, no chrome. The point of this room is the conversation —
            hold the work as a single column and let the notes do the rest.
          </p>

          <textarea
            rows={14}
            defaultValue={SEED}
            aria-label="Meeting notes"
            className="mt-8 block w-full resize-none rounded-lg border border-border bg-background p-4 font-mono text-body leading-relaxed text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />

          <div className="mt-6 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRecording((r) => !r)}
            >
              {recording ? (
                <>
                  <Pause /> Pause
                </>
              ) : (
                <>
                  <Play /> Resume
                </>
              )}
            </Button>
            <Button size="sm">Save &amp; exit</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
