import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createResult, listResults } from "@/lib/db/queries";

export function GET(req: Request) {
  const url = new URL(req.url);
  const studentId = url.searchParams.get("studentId") ?? undefined;
  const goalId = url.searchParams.get("goalId") ?? undefined;
  const rows = listResults({ studentId, goalId });
  return NextResponse.json(rows);
}

const schema = z.object({
  // Optional client-minted id; replays with the same id return the
  // existing row instead of inserting a duplicate.
  id: z.string().uuid().optional(),
  goalId: z.string().min(1),
  values: z.record(z.string(), z.unknown()),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  try {
    const row = createResult(parsed.data);
    revalidatePath(`/students/${row.studentId}`);
    revalidatePath(`/students/${row.studentId}/goals/${row.goalId}`);
    return NextResponse.json({ id: row.id, studentId: row.studentId });
  } catch (e) {
    return NextResponse.json(
      { error: "failed", reason: String(e) },
      { status: 400 },
    );
  }
}
