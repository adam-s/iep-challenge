import { randomUUID } from "node:crypto";
import { challengeDifferentiationWorkflow } from "@/challenge/workflow";
import { saveDifferentiationRun } from "@/challenge/runs";
import {
  differentiationRunInputSchema,
  differentiationRunOutputSchema,
} from "@/challenge/schemas";
import { DEBUG } from "@/lib/debug";

const STEP_LABELS: Record<string, string> = {
  "screen-teacher-request": "Screen teacher request",
  "load-challenge-context": "Load IEP and lesson",
  "retrieve-instructional-evidence": "Retrieve instructional evidence",
  "generate-differentiation-pack": "Generate differentiation pack",
  "validate-differentiation-pack": "Validate output",
};

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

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

  const encoder = new TextEncoder();
  const runId = randomUUID();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(sse(event, data)));
        } catch {
          // Client disconnected.
        }
      };

      send("run-start", { runId });

      const run = await challengeDifferentiationWorkflow.createRun({ runId });
      const unsubscribe = run.watch((event) => {
        // Mastra emits a stream of events; we surface step lifecycle to the
        // dashboard so the user sees progress before the final pack lands.
        const e = event as {
          type?: string;
          payload?: { id?: string; status?: string };
        };
        if (e?.type === "workflow-step-start" && e.payload?.id) {
          send("step-start", {
            stepId: e.payload.id,
            label: STEP_LABELS[e.payload.id] ?? e.payload.id,
          });
        } else if (e?.type === "workflow-step-finish" && e.payload?.id) {
          send("step-finish", {
            stepId: e.payload.id,
            label: STEP_LABELS[e.payload.id] ?? e.payload.id,
            status: e.payload.status ?? "success",
          });
        } else if (
          e?.type === "workflow-step-suspended" ||
          e?.type === "workflow-canceled"
        ) {
          send("step-suspended", { type: e.type, payload: e.payload });
        }
      });

      try {
        const result = await run.start({ inputData: input });
        if (result.status !== "success") {
          const failError =
            result.status === "failed"
              ? (result as {
                  error?: { message?: string; bypassAvailable?: boolean };
                }).error
              : undefined;
          send("error", {
            error: "workflow did not complete",
            status: result.status,
            detail:
              failError?.message ??
              "workflow ended before producing a completed pack",
            bypassAvailable: Boolean(failError?.bypassAvailable),
          });
        } else {
          const output = differentiationRunOutputSchema.parse(result.result);
          saveDifferentiationRun(output);
          send("done", output);
        }
      } catch (err) {
        const e = err as Error & { bypassAvailable?: boolean };
        DEBUG("api/differentiation-runs/stream", "workflow-error", () => ({
          error: e.message,
          bypassAvailable: Boolean(e.bypassAvailable),
        }));
        send("error", {
          error: "differentiation workflow failed",
          detail: e.message,
          bypassAvailable: Boolean(e.bypassAvailable),
        });
      } finally {
        try {
          unsubscribe();
        } catch {
          // ignore
        }
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
