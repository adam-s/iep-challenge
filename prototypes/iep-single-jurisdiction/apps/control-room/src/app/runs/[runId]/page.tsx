import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge, Box, Button, Flex, Heading, Separator, Text } from "@radix-ui/themes";
import type { ExpectResult } from "../../../orchestrator/expects";
import {
  summarizeDiff,
  type CellDiff,
} from "../../../orchestrator/run-diff";
import { stepDir, type PersonaSnapshot, type RunManifest } from "../../../lib/wire";
import { Grid } from "./Grid";
import {
  buildGridViewModel,
  jpgUrlBuilder,
  type GridViewModel,
} from "./view-model";

// Run-detail page. Reads everything from disk: the manifest, every
// per-persona JSON sidecar for every step. Renders a persona × step
// grid; the Grid component (client) handles the drawer overlay when a
// cell is clicked.
//
// URL: /runs/<runId>?wf=<workflowId>
//
// `wf` is a hint — the page can also resolve the workflow by scanning
// the runs root for a directory containing this runId. The CLI always
// emits the hinted form so a printed URL works without scanning.

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

function runsRoot(): string {
  return resolve(process.cwd(), "..", "..", ".snapshots", "control-room", "runs");
}

async function resolveRunDir(
  runId: string,
  wfHint?: string,
): Promise<{ workflowId: string; dir: string } | null> {
  if (wfHint) {
    const dir = resolve(runsRoot(), wfHint, runId);
    try {
      await readFile(resolve(dir, "manifest.json"), "utf8");
      return { workflowId: wfHint, dir };
    } catch {
      // fall through to scan
    }
  }
  let workflows: string[];
  try {
    workflows = await readdir(runsRoot());
  } catch {
    return null;
  }
  for (const wf of workflows) {
    const dir = resolve(runsRoot(), wf, runId);
    try {
      await readFile(resolve(dir, "manifest.json"), "utf8");
      return { workflowId: wf, dir };
    } catch {
      // not in this workflow
    }
  }
  return null;
}

async function loadSnapshots(
  runDir: string,
  cast: string[],
  stepIds: string[],
): Promise<Map<string, PersonaSnapshot | null>> {
  const out = new Map<string, PersonaSnapshot | null>();
  await Promise.all(
    stepIds.flatMap((stepId, stepIndex) =>
      cast.map(async (label) => {
        const path = resolve(
          runDir,
          "steps",
          stepDir(stepIndex, stepId),
          "personas",
          `${label}.json`,
        );
        try {
          const raw = await readFile(path, "utf8");
          out.set(`${stepIndex}:${label}`, JSON.parse(raw) as PersonaSnapshot);
        } catch {
          out.set(`${stepIndex}:${label}`, null);
        }
      }),
    ),
  );
  return out;
}

async function loadExpects(
  runDir: string,
  stepIds: string[],
): Promise<Map<number, ExpectResult[]>> {
  const out = new Map<number, ExpectResult[]>();
  await Promise.all(
    stepIds.map(async (stepId, stepIndex) => {
      const path = resolve(
        runDir,
        "steps",
        stepDir(stepIndex, stepId),
        "expects.json",
      );
      try {
        const raw = await readFile(path, "utf8");
        out.set(stepIndex, JSON.parse(raw) as ExpectResult[]);
      } catch {
        // Step authored no expects — leave the map entry absent.
      }
    }),
  );
  return out;
}

type Props = {
  params: Promise<{ runId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RunDetailPage({ params, searchParams }: Props) {
  const { runId } = await params;
  const sp = await searchParams;
  const wfHint = pickString(sp.wf);
  // Normalize vs=<self> to undefined so the DiffControls header falls
  // through to the "compare with previous" CTA instead of "baseline
  // not found." A self-compare URL is a no-op, not an error.
  const vsRunIdRaw = pickString(sp.vs);
  const vsRunId = vsRunIdRaw && vsRunIdRaw !== runId ? vsRunIdRaw : undefined;

  const resolved = await resolveRunDir(runId, wfHint);
  if (!resolved) notFound();

  const manifestRaw = await readFile(
    resolve(resolved.dir, "manifest.json"),
    "utf8",
  );
  const manifest = JSON.parse(manifestRaw) as RunManifest;

  const [snapshots, expectsByStep] = await Promise.all([
    loadSnapshots(resolved.dir, manifest.cast, manifest.stepIds),
    loadExpects(resolved.dir, manifest.stepIds),
  ]);

  // If the operator asked for a diff (`?vs=<runId>`), load the baseline
  // run's snapshots + expects against the SAME cast/stepIds. Mismatch
  // cells come back as "lifecycle" diffs from diffCell, which is the
  // honest answer: that persona/step didn't exist in the baseline.
  // (vs=self was already normalized to undefined above.)
  let baseline: { runId: string; snapshots: typeof snapshots; expectsByStep: typeof expectsByStep } | undefined;
  if (vsRunId) {
    const baselineDir = resolve(runsRoot(), resolved.workflowId, vsRunId);
    try {
      await readFile(resolve(baselineDir, "manifest.json"), "utf8");
      const [bs, be] = await Promise.all([
        loadSnapshots(baselineDir, manifest.cast, manifest.stepIds),
        loadExpects(baselineDir, manifest.stepIds),
      ]);
      baseline = { runId: vsRunId, snapshots: bs, expectsByStep: be };
    } catch {
      // Baseline missing — render single-run view; the header will
      // surface "baseline not found" rather than silently dropping.
      baseline = undefined;
    }
  }

  const viewModel = buildGridViewModel({
    manifest,
    snapshots,
    expectsByStep,
    jpgUrlFor: jpgUrlBuilder(manifest.workflowId, manifest.runId),
    baseline,
  });

  // Tally for the header. The harness is doing its job when this is
  // green; red cells are real gaps in apps/admin or apps/case.
  const summary = summarize(viewModel);
  const diffs = baseline
    ? viewModel.cells.flatMap((row) =>
        row.map((c) => c.diff).filter((d): d is CellDiff => d !== undefined),
      )
    : null;
  const diffSummary = diffs ? summarizeDiff(diffs) : null;

  // Most-recent prior run of the same workflow — surface as the default
  // "compare with previous" target. Sort by directory mtime; on disk
  // it's a bare folder, no startedAt readback needed.
  const previousRunId = await findPreviousRunId(
    resolved.workflowId,
    runId,
  );

  return (
    <Box style={{ minHeight: "100vh", padding: "var(--space-6)" }}>
      <Flex direction="column" gap="4" style={{ maxWidth: "100%" }}>
        <Box>
          <Flex justify="between" align="start" gap="3" wrap="wrap">
            <Box style={{ minWidth: 0 }}>
              <Heading
                size="6"
                weight="medium"
                style={{ letterSpacing: "-0.01em" }}
              >
                {manifest.workflowId}
              </Heading>
              <Flex gap="3" align="baseline" mt="1" wrap="wrap">
                <Text size="2" color="gray" style={MONO}>
                  {manifest.runId}
                </Text>
                <Text size="2" color="gray">·</Text>
                <Text size="2" color="gray">
                  {manifest.cast.length} personas × {manifest.stepIds.length} steps
                </Text>
                <Text size="2" color="gray">·</Text>
                <ChipSummary
                  ok={summary.ok}
                  warn={summary.warn}
                  noChange={summary.noChange}
                  empty={summary.empty}
                />
              </Flex>
            </Box>
            <DiffControls
              currentRunId={manifest.runId}
              workflowId={manifest.workflowId}
              previousRunId={previousRunId}
              vsRunId={vsRunId}
              baselineResolved={baseline?.runId}
              diffSummary={diffSummary}
            />
          </Flex>
        </Box>

        <Grid viewModel={serializeViewModel(viewModel)} />
      </Flex>
    </Box>
  );
}

function DiffControls({
  currentRunId,
  workflowId,
  previousRunId,
  vsRunId,
  baselineResolved,
  diffSummary,
}: {
  currentRunId: string;
  workflowId: string;
  previousRunId: string | undefined;
  vsRunId: string | undefined;
  baselineResolved: string | undefined;
  diffSummary: ReturnType<typeof summarizeDiff> | null;
}) {
  const wfQs = `?wf=${encodeURIComponent(workflowId)}`;
  // Three states:
  //   1. Operator asked for a baseline that exists  → show diff summary
  //      + a "view single run" toggle.
  //   2. Operator asked for a baseline that doesn't exist → show error.
  //   3. No baseline requested → offer a "compare with previous" CTA
  //      pointing at the most recent prior run (when one exists).
  if (vsRunId && vsRunId === baselineResolved && diffSummary) {
    return (
      <Flex direction="column" gap="2" align="end">
        <Flex gap="2" align="center" wrap="wrap" justify="end">
          <Badge color="indigo" variant="solid" radius="full">
            diff vs prior run
          </Badge>
          <Text size="1" color="gray" style={MONO}>
            {baselineResolved}
          </Text>
        </Flex>
        <Flex gap="3" align="center" style={MONO} wrap="wrap" justify="end">
          <Text size="2" color={diffSummary.changedCells > 0 ? "indigo" : "green"}>
            {diffSummary.changedCells === 0
              ? "↻ no changes"
              : `${diffSummary.changedCells}/${diffSummary.totalCells} changed`}
          </Text>
          {diffSummary.byReason.derived > 0 ? (
            <Text size="1" color="gray">
              derived×{diffSummary.byReason.derived}
            </Text>
          ) : null}
          {diffSummary.byReason.expects > 0 ? (
            <Text size="1" color="gray">
              expects×{diffSummary.byReason.expects}
            </Text>
          ) : null}
          {diffSummary.byReason.agreement > 0 ? (
            <Text size="1" color="gray">
              agreement×{diffSummary.byReason.agreement}
            </Text>
          ) : null}
          {diffSummary.byReason.console > 0 ? (
            <Text size="1" color="red">
              console×{diffSummary.byReason.console}
            </Text>
          ) : null}
          {diffSummary.byReason.lifecycle > 0 ? (
            <Text size="1" color="gray">
              lifecycle×{diffSummary.byReason.lifecycle}
            </Text>
          ) : null}
        </Flex>
        <Link href={`/runs/${currentRunId}${wfQs}`} style={{ textDecoration: "none" }}>
          <Button variant="soft" color="gray" size="1">
            View single run
          </Button>
        </Link>
      </Flex>
    );
  }
  if (vsRunId && !baselineResolved) {
    return (
      <Flex direction="column" gap="2" align="end">
        <Badge color="red" variant="soft" radius="full">
          baseline not found
        </Badge>
        <Text size="1" color="gray" style={MONO}>
          {vsRunId}
        </Text>
        <Link href={`/runs/${currentRunId}${wfQs}`} style={{ textDecoration: "none" }}>
          <Button variant="soft" color="gray" size="1">
            View single run
          </Button>
        </Link>
      </Flex>
    );
  }
  if (previousRunId) {
    return (
      <Link
        href={`/runs/${currentRunId}${wfQs}&vs=${encodeURIComponent(previousRunId)}`}
        style={{ textDecoration: "none" }}
      >
        <Button variant="soft" color="indigo" size="2">
          Compare with previous run ↗
        </Button>
      </Link>
    );
  }
  return (
    <Text size="1" color="gray">
      first run on disk · no baseline yet
    </Text>
  );
}

function pickString(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

// Find the most recent prior run of the same workflow. Ordering by
// directory mtime so we don't have to read every manifest just to
// extract startedAt. Returns undefined when this is the first run on
// disk (no baseline to compare against).
async function findPreviousRunId(
  workflowId: string,
  currentRunId: string,
): Promise<string | undefined> {
  const dir = resolve(runsRoot(), workflowId);
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return undefined;
  }
  const stamped = await Promise.all(
    names
      .filter((n) => n !== currentRunId)
      .map(async (n) => {
        try {
          const s = await stat(resolve(dir, n));
          return { name: n, mtimeMs: s.mtimeMs };
        } catch {
          return null;
        }
      }),
  );
  const valid = stamped.filter(
    (e): e is { name: string; mtimeMs: number } => e !== null,
  );
  valid.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return valid[0]?.name;
}

function summarize(vm: GridViewModel): {
  ok: number;
  warn: number;
  noChange: number;
  empty: number;
} {
  let ok = 0;
  let warn = 0;
  let noChange = 0;
  let empty = 0;
  for (const row of vm.cells) {
    for (const c of row) {
      if (c.kind === "no-change") noChange++;
      else if (c.kind === "empty") empty++;
      else if (c.tone === "warn") warn++;
      else ok++;
    }
  }
  return { ok, warn, noChange, empty };
}

function ChipSummary({
  ok,
  warn,
  noChange,
  empty,
}: {
  ok: number;
  warn: number;
  noChange: number;
  empty: number;
}) {
  return (
    <Flex gap="3" style={MONO}>
      <Text size="2" color={ok > 0 ? "green" : "gray"}>
        {ok} ✓
      </Text>
      {warn > 0 ? (
        <Text size="2" color="red">
          {warn} ✗
        </Text>
      ) : null}
      {noChange > 0 ? (
        <Text size="2" color="gray">
          {noChange} ↻
        </Text>
      ) : null}
      {empty > 0 ? (
        <Text size="2" color="gray">
          {empty} ⋯
        </Text>
      ) : null}
    </Flex>
  );
}

// The Map in the view model doesn't serialize cleanly across the
// server→client boundary in React 19. Drop it before passing; the
// client component rebuilds it from the cells array.
function serializeViewModel(vm: GridViewModel): SerializedViewModel {
  return {
    manifest: vm.manifest,
    personaLabels: vm.personaLabels,
    stepIds: vm.stepIds,
    cells: vm.cells,
    baselineRunId: vm.baselineRunId,
  };
}

export type SerializedViewModel = {
  manifest: RunManifest;
  personaLabels: string[];
  stepIds: string[];
  cells: GridViewModel["cells"];
  baselineRunId?: string;
};
