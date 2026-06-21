import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import {
  Badge,
  Box,
  Card,
  Container,
  Flex,
  Heading,
  Text,
} from "@radix-ui/themes";
import Link from "next/link";

// Dashboard root. Two sections:
//
//   1. Workflows — every workflow JSON checked into
//      apps/control-room/workflows/. Each card shows the cast +
//      step count + the CLI command to run it. Independent of
//      whether the workflow has ever been driven.
//
//   2. Runs — directories under
//      .snapshots/control-room/runs/<workflow>/<runId>/, newest
//      first, linking to /runs/<runId>.
//
// Server component — no client JS needed.

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

type RunRow = {
  workflowId: string;
  runId: string;
  mtimeMs: number;
};

type WorkflowRow = {
  id: string;
  title: string;
  cast: string[];
  stepCount: number;
  file: string;
};

function runsRoot(): string {
  // Walk up from cwd to find the workspace .snapshots/ root.
  return resolve(process.cwd(), "..", "..", ".snapshots", "control-room", "runs");
}

function workflowsRoot(): string {
  return resolve(process.cwd(), "workflows");
}

async function listWorkflows(): Promise<WorkflowRow[]> {
  const root = workflowsRoot();
  let entries: string[];
  try {
    entries = await readdir(root);
  } catch {
    return [];
  }
  const rows: WorkflowRow[] = [];
  for (const file of entries) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await readFile(resolve(root, file), "utf8");
      const parsed = JSON.parse(raw) as {
        id?: unknown;
        title?: unknown;
        cast?: unknown;
        steps?: unknown;
      };
      if (
        typeof parsed.id !== "string" ||
        typeof parsed.title !== "string" ||
        !Array.isArray(parsed.cast) ||
        !Array.isArray(parsed.steps)
      ) {
        continue;
      }
      rows.push({
        id: parsed.id,
        title: parsed.title,
        cast: parsed.cast.filter((c): c is string => typeof c === "string"),
        stepCount: parsed.steps.length,
        file,
      });
    } catch {
      // skip malformed
    }
  }
  rows.sort((a, b) => a.id.localeCompare(b.id));
  return rows;
}

async function listRuns(): Promise<RunRow[]> {
  const root = runsRoot();
  let workflows: string[];
  try {
    workflows = await readdir(root);
  } catch {
    return [];
  }
  const rows: RunRow[] = [];
  for (const workflowId of workflows) {
    const wfDir = resolve(root, workflowId);
    let runs: string[] = [];
    try {
      runs = await readdir(wfDir);
    } catch {
      continue;
    }
    for (const runId of runs) {
      const runDir = resolve(wfDir, runId);
      try {
        const s = await stat(runDir);
        if (s.isDirectory()) {
          rows.push({ workflowId, runId, mtimeMs: s.mtimeMs });
        }
      } catch {
        // skip
      }
    }
  }
  rows.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return rows;
}

export default async function Page() {
  const [rows, workflows] = await Promise.all([listRuns(), listWorkflows()]);

  return (
    <Container size="3" py="9" px="6">
      <Flex direction="column" gap="6">
        <Box>
          <Heading size="8" weight="medium" style={{ letterSpacing: "-0.02em" }}>
            Control Room
          </Heading>
          <Text size="3" color="gray" mt="2" as="p">
            Multi-actor development harness. Workflows you can drive,
            and the runs they&rsquo;ve produced.
          </Text>
        </Box>

        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Flex justify="between" align="baseline">
              <Heading size="4" weight="medium">
                Workflows
              </Heading>
              <Text size="1" color="gray" style={MONO}>
                {workflows.length} checked in
              </Text>
            </Flex>
            {workflows.length === 0 ? (
              <Box py="6">
                <Text size="2" color="gray">
                  No workflows found under{" "}
                  <Text size="2" as="span" style={MONO}>
                    apps/control-room/workflows/
                  </Text>
                  .
                </Text>
              </Box>
            ) : (
              <Flex direction="column" gap="2">
                {workflows.map((w) => (
                  <Link
                    key={w.id}
                    href={`/workflows/${encodeURIComponent(w.id)}`}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <Box
                      p="3"
                      style={{
                        border: "1px solid var(--gray-a4)",
                        borderRadius: "var(--radius-3)",
                        background: "var(--color-panel-translucent)",
                      }}
                    >
                      <Flex direction="column" gap="2">
                        <Flex justify="between" align="baseline" gap="3">
                          <Text size="2" weight="medium">
                            {w.title}
                          </Text>
                          <Text size="1" color="gray" style={MONO}>
                            {w.stepCount} step{w.stepCount === 1 ? "" : "s"} ·{" "}
                            view grid →
                          </Text>
                        </Flex>
                        <Flex gap="2" wrap="wrap" align="center">
                          <Text size="1" color="gray" style={MONO}>
                            {w.id}
                          </Text>
                          <Text size="1" color="gray">
                            ·
                          </Text>
                          {w.cast.map((c) => (
                            <Badge
                              key={c}
                              color="gray"
                              variant="soft"
                              radius="full"
                              size="1"
                            >
                              {c}
                            </Badge>
                          ))}
                        </Flex>
                      </Flex>
                    </Box>
                  </Link>
                ))}
              </Flex>
            )}
          </Flex>
        </Card>

        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Flex justify="between" align="baseline">
              <Heading size="4" weight="medium">
                Runs
              </Heading>
              <Text size="1" color="gray" style={MONO}>
                {rows.length} total
              </Text>
            </Flex>
            {rows.length === 0 ? (
              <Box py="6">
                <Text size="2" color="gray">
                  No runs on disk yet. Produce one with{" "}
                  <Text size="2" as="span" style={MONO}>
                    pnpm --filter control-room run-workflow &lt;workflow-id&gt;
                  </Text>
                  .
                </Text>
              </Box>
            ) : (
              <Flex direction="column" gap="2">
                {rows.map((r) => (
                  <Link
                    key={`${r.workflowId}/${r.runId}`}
                    href={`/runs/${r.runId}?wf=${encodeURIComponent(r.workflowId)}`}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <Box
                      p="3"
                      style={{
                        border: "1px solid var(--gray-a4)",
                        borderRadius: "var(--radius-3)",
                        background: "var(--color-panel-translucent)",
                      }}
                    >
                      <Flex justify="between" align="baseline" gap="4">
                        <Flex direction="column" gap="1" style={{ minWidth: 0 }}>
                          <Text size="2" weight="medium" style={MONO}>
                            {r.runId}
                          </Text>
                          <Text size="1" color="gray" style={MONO}>
                            {r.workflowId}
                          </Text>
                        </Flex>
                        <Text size="1" color="gray">
                          {new Date(r.mtimeMs).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </Text>
                      </Flex>
                    </Box>
                  </Link>
                ))}
              </Flex>
            )}
          </Flex>
        </Card>
      </Flex>
    </Container>
  );
}
