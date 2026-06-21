import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import type { NextRequest } from "next/server";

// Serve a per-(workflow, run, stepDir, label) JPG from disk.
// The Grid component embeds JPG paths under /api/jpg/...; this route
// reads the file and streams it. Keeps browsers off file://, keeps the
// dashboard process the only thing that touches the artifact tree.
//
// SAFE_ID guards each segment against path traversal: each segment must
// be alphanumerics + `-`/`_`. The stepDir is the NNNN-<id> form the
// snapshotter writes; the label is one of the cast labels.

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

function runsRoot(): string {
  return resolve(process.cwd(), "..", "..", ".snapshots", "control-room", "runs");
}

type Params = {
  params: Promise<{
    workflowId: string;
    runId: string;
    stepDir: string;
    label: string;
  }>;
};

export async function GET(_req: NextRequest, { params }: Params) {
  const { workflowId, runId, stepDir, label } = await params;
  if (
    !SAFE_ID.test(workflowId) ||
    !SAFE_ID.test(runId) ||
    !SAFE_ID.test(stepDir) ||
    !label.endsWith(".jpg")
  ) {
    return new Response("invalid path", { status: 400 });
  }
  const labelOnly = label.slice(0, -".jpg".length);
  if (!SAFE_ID.test(labelOnly)) {
    return new Response("invalid label", { status: 400 });
  }
  const filePath = resolve(
    runsRoot(),
    workflowId,
    runId,
    "steps",
    stepDir,
    "personas",
    `${labelOnly}.jpg`,
  );
  try {
    const s = await stat(filePath);
    if (!s.isFile()) return new Response("not found", { status: 404 });
  } catch {
    return new Response("not found", { status: 404 });
  }
  const stream = createReadStream(filePath);
  return new Response(stream as unknown as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
