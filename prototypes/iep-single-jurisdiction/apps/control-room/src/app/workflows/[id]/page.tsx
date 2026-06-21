import { readdir, readFile, stat } from "node:fs/promises";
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
import { notFound } from "next/navigation";
import { parseWorkflow, type Workflow } from "../../../orchestrator/workflow-schema";
import { DriveRunButton } from "./DriveRunButton";
import { PreviewGrid } from "./PreviewGrid";

// Per-workflow detail page. Loaded with no runs on disk, it still
// shows the SHAPE of the journey: persona × step grid layout, the
// step kinds + actors + expects, and the CLI command to drive a
// real run. Once runs exist they list newest-first below.
//
// Server component; no client JS needed.

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

type RunRow = {
  runId: string;
  mtimeMs: number;
};

interface RouteParams {
  params: Promise<{ id: string }>;
}

function workflowsRoot(): string {
  return resolve(process.cwd(), "workflows");
}

function runsRoot(): string {
  return resolve(process.cwd(), "..", "..", ".snapshots", "control-room", "runs");
}

async function loadWorkflow(id: string): Promise<Workflow | null> {
  const root = workflowsRoot();
  let entries: string[];
  try {
    entries = await readdir(root);
  } catch {
    return null;
  }
  for (const file of entries) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await readFile(resolve(root, file), "utf8");
      const parsed = JSON.parse(raw) as { id?: unknown };
      if (parsed.id === id) {
        return parseWorkflow(JSON.parse(raw));
      }
    } catch {
      // skip malformed
    }
  }
  return null;
}

async function listRunsForWorkflow(id: string): Promise<RunRow[]> {
  const dir = resolve(runsRoot(), id);
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return [];
  }
  const out: RunRow[] = [];
  for (const runId of entries) {
    try {
      const s = await stat(resolve(dir, runId));
      if (s.isDirectory()) out.push({ runId, mtimeMs: s.mtimeMs });
    } catch {
      // skip
    }
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

export default async function WorkflowDetailPage({ params }: RouteParams) {
  const { id } = await params;
  const workflow = await loadWorkflow(id);
  if (!workflow) notFound();

  const runs = await listRunsForWorkflow(workflow.id);

  return (
    <Container size="4" py="9" px="6">
      <Flex direction="column" gap="6">
        <Box>
          <Link
            href="/"
            style={{
              color: "var(--gray-11)",
              textDecoration: "none",
              fontSize: 13,
            }}
          >
            ← back to dashboard
          </Link>
          <Heading
            size="7"
            weight="medium"
            mt="3"
            style={{ letterSpacing: "-0.01em" }}
          >
            {workflow.title}
          </Heading>
          <Flex gap="2" mt="2" align="center" wrap="wrap">
            <Text size="2" color="gray" style={MONO}>
              {workflow.id}
            </Text>
            <Text size="2" color="gray">
              ·
            </Text>
            <Text size="2" color="gray">
              fixture
            </Text>
            <Text size="2" color="gray" style={MONO}>
              {workflow.seed}
            </Text>
            <Text size="2" color="gray">
              ·
            </Text>
            <Text size="2" color="gray">
              {workflow.steps.length} step{workflow.steps.length === 1 ? "" : "s"}
            </Text>
          </Flex>
          <Flex gap="2" mt="2" wrap="wrap" align="center">
            <Text size="1" color="gray" style={{ marginRight: 4 }}>
              CAST
            </Text>
            {workflow.cast.map((c) => (
              <Badge key={c} color="gray" variant="soft" radius="full" size="1">
                {c}
              </Badge>
            ))}
          </Flex>
        </Box>

        {/* Preview grid — persona × step shape with placeholder cells.
            Once a run exists, the /runs/<runId> route will render the
            same shape with real screenshots + agreement chips. */}
        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Flex justify="between" align="baseline">
              <Heading size="4" weight="medium">
                Preview grid · persona × step
              </Heading>
              <Text size="1" color="gray" style={MONO}>
                {workflow.cast.length} × {workflow.steps.length} ={" "}
                {workflow.cast.length * workflow.steps.length} cells
              </Text>
            </Flex>
            <Text size="1" color="gray">
              This is the shape the harness fills in when you drive a run.
              Each cell becomes one persona&rsquo;s view at one step.
              Click any cell to inspect the spec; click &ldquo;Drive a run&rdquo;
              below to fill them in.
            </Text>
            <PreviewGrid workflow={workflow} />
          </Flex>
        </Card>

        {/* Steps table — chronological detail */}
        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Heading size="4" weight="medium">
              Steps
            </Heading>
            <Flex direction="column" gap="1">
              {workflow.steps.map((step, i) => (
                <Flex
                  key={step.id}
                  gap="3"
                  align="baseline"
                  py="2"
                  style={{
                    borderTop:
                      i === 0 ? "none" : "1px solid var(--gray-a3)",
                  }}
                >
                  <Text
                    size="1"
                    color="gray"
                    style={{ ...MONO, width: 32 }}
                  >
                    {String(i).padStart(2, "0")}
                  </Text>
                  <Badge
                    color={
                      step.kind === "act"
                        ? "indigo"
                        : step.kind === "navigate"
                          ? "gray"
                          : "green"
                    }
                    variant="soft"
                    radius="full"
                    size="1"
                  >
                    {step.kind}
                  </Badge>
                  {step.kind !== "snapshot" ? (
                    <Badge color="gray" variant="outline" radius="full" size="1">
                      {step.actor}
                    </Badge>
                  ) : null}
                  <Box style={{ flex: 1 }}>
                    <Text size="2" style={MONO}>
                      {step.id}
                    </Text>
                    {step.kind === "navigate" ? (
                      <Text
                        size="1"
                        color="gray"
                        as="p"
                        mt="1"
                        style={MONO}
                      >
                        {step.path}
                      </Text>
                    ) : step.kind === "act" ? (
                      <Text
                        size="1"
                        color="gray"
                        as="p"
                        mt="1"
                        style={MONO}
                      >
                        {step.act.name}
                        {step.act.intent ? ` · intent=${step.act.intent}` : ""}
                      </Text>
                    ) : null}
                    {step.expect && step.expect.length > 0 ? (
                      <Box mt="2">
                        <Text size="1" color="gray">
                          asserts:
                        </Text>
                        <Flex direction="column" gap="1" mt="1">
                          {step.expect.map((e, ei) => (
                            <Text
                              key={ei}
                              size="1"
                              color="gray"
                              style={MONO}
                            >
                              {e.actor} · {e.kind} ·{" "}
                              {"queueKind" in e
                                ? e.queueKind
                                : "badgeKind" in e
                                  ? e.badgeKind
                                  : e.auditVerb}
                            </Text>
                          ))}
                        </Flex>
                      </Box>
                    ) : null}
                  </Box>
                </Flex>
              ))}
            </Flex>
          </Flex>
        </Card>

        {/* Drive run — one click, server-action triggers the same
            CLI under the hood. No shell needed. */}
        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Heading size="4" weight="medium">
              Drive a run
            </Heading>
            <DriveRunButton workflowId={workflow.id} />
          </Flex>
        </Card>

        {/* Runs of this workflow */}
        <Card size="3" variant="surface">
          <Flex direction="column" gap="3" p="3">
            <Flex justify="between" align="baseline">
              <Heading size="4" weight="medium">
                Runs of {workflow.id}
              </Heading>
              <Text size="1" color="gray" style={MONO}>
                {runs.length} on disk
              </Text>
            </Flex>
            {runs.length === 0 ? (
              <Text size="2" color="gray">
                No runs yet. Once the CLI produces one it&rsquo;ll appear here.
              </Text>
            ) : (
              <Flex direction="column" gap="2">
                {runs.map((r) => (
                  <Link
                    key={r.runId}
                    href={`/runs/${r.runId}?wf=${encodeURIComponent(workflow.id)}`}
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
                        <Text size="2" weight="medium" style={MONO}>
                          {r.runId}
                        </Text>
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
