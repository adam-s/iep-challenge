"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { playNextStep, playAllSteps, resetScenario } from "./actions";

export function ScenarioControls({
  slug,
  canPlay,
}: {
  slug: string;
  canPlay: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="default"
        disabled={pending || !canPlay}
        onClick={() => startTransition(() => playNextStep(slug).then(() => undefined))}
      >
        Play next step
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending || !canPlay}
        onClick={() => startTransition(() => playAllSteps(slug).then(() => undefined))}
      >
        Play all
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => startTransition(() => resetScenario(slug).then(() => undefined))}
      >
        Reset
      </Button>
    </div>
  );
}
