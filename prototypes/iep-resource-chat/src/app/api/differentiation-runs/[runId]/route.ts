import { getDifferentiationRun } from "@/challenge/runs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const run = getDifferentiationRun(runId);

  if (!run) {
    return Response.json(
      { error: "differentiation run not found", runId },
      { status: 404 },
    );
  }

  return Response.json(run);
}
