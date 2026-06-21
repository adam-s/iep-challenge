// Live composed preview of a four-component IEP goal. Reuses
// composeGoalStatement() from src/lib/goal-statement.ts so the preview
// follows the same Texas Q&A pattern that the capture page renders.

import { composeGoalStatement } from "@/lib/goal-statement";

export function TexasQAPreview({
  timeframe,
  conditions,
  observableBehavior,
  criterion,
}: {
  timeframe: string;
  conditions: string;
  observableBehavior: string;
  criterion: string;
}) {
  const composed = composeGoalStatement({
    timeframe,
    conditions,
    observableBehavior,
    criterion,
  });
  if (!composed) {
    return (
      <p className="text-xs text-muted-foreground">
        Drag phrases into the four slots, or type custom text, to compose
        the Texas Q&amp;A goal statement.
      </p>
    );
  }
  return (
    <p className="text-sm leading-relaxed">
      <span className="font-medium">{composed}</span>
      <span className="text-muted-foreground">.</span>
    </p>
  );
}
