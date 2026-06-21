import { randomUUID } from "node:crypto";
import { challengeDifferentiationWorkflow } from "@/challenge/workflow";
import { saveDifferentiationRun } from "@/challenge/runs";
import {
  differentiationRunInputSchema,
  differentiationRunOutputSchema,
} from "@/challenge/schemas";

export async function POST(req: Request) {
  let input;
  try {
    input = differentiationRunInputSchema.parse(await req.json());
  } catch (err) {
    return Response.json(
      { error: "invalid request body", detail: (err as Error).message },
      { status: 400 },
    );
  }

  try {
    const runId = randomUUID();
    const run = await challengeDifferentiationWorkflow.createRun({ runId });
    const result = await run.start({ inputData: input });

    if (result.status !== "success") {
      const failError =
        result.status === "failed"
          ? (result as { error: Error & { bypassAvailable?: boolean } }).error
          : undefined;
      return Response.json(
        {
          error: "workflow did not complete",
          status: result.status,
          detail:
            failError?.message ??
            "workflow ended before producing a completed differentiation pack",
          bypassAvailable: Boolean(failError?.bypassAvailable),
        },
        { status: 500 },
      );
    }

    const output = differentiationRunOutputSchema.parse(result.result);
    return Response.json(saveDifferentiationRun(output));
  } catch (err) {
    const e = err as Error & { bypassAvailable?: boolean };
    console.error("[/api/differentiation-runs] workflow failed:", e);
    return Response.json(
      {
        error: "differentiation workflow failed",
        detail: e.message,
        bypassAvailable: Boolean(e.bypassAvailable),
      },
      { status: 500 },
    );
  }
}
