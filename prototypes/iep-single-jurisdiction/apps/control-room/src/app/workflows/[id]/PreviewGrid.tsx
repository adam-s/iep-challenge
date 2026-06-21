"use client";

import {
  Badge,
  Box,
  Button,
  Card,
  Dialog,
  Flex,
  Heading,
  IconButton,
  Separator,
  Text,
  Theme,
  VisuallyHidden,
} from "@radix-ui/themes";
import { useMemo, useState } from "react";
import { Drawer } from "vaul";
import type { Workflow } from "../../../orchestrator/workflow-schema";

// The persona × step grid for a workflow's detail page. Each cell is
// clickable; click opens the same right-side drawer pattern as the
// per-run Grid (image area, "Open full screenshot" button, state
// JSON), but the content is the *spec* of that (persona, step) — what
// the harness intends to capture — instead of a real captured run.
//
// When a run exists, the operator would jump to /runs/<runId> for
// real snapshots. This preview is for the unrun case.

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

type Step = Workflow["steps"][number];
type ExpectEntry = NonNullable<Step["expect"]>[number];

type Cell = {
  cellId: string;
  personaLabel: string;
  stepIndex: number;
  step: Step;
  isActor: boolean;
  // Expects from this step that target this persona.
  expectsForActor: ExpectEntry[];
};

export function PreviewGrid({ workflow }: { workflow: Workflow }) {
  // viewCellId — which cell the user has activated (drawer OR modal)
  // viewMode — which surface is currently visible for that cell.
  // When the modal opens we set viewMode="modal", which closes the
  // drawer (so the two surfaces don't stack visually). Closing the
  // modal returns to "drawer". Closing the drawer clears the cell.
  const [viewCellId, setViewCellId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"drawer" | "modal">("drawer");

  const cellsById = useMemo(() => {
    const m = new Map<string, Cell>();
    for (let rowIndex = 0; rowIndex < workflow.cast.length; rowIndex++) {
      const personaLabel = workflow.cast[rowIndex];
      for (let stepIndex = 0; stepIndex < workflow.steps.length; stepIndex++) {
        const step = workflow.steps[stepIndex];
        const isActor =
          step.kind !== "snapshot" && step.actor === personaLabel;
        const expectsForActor = (step.expect ?? []).filter(
          (e) => e.actor === personaLabel,
        );
        const cellId = `${stepIndex}.${personaLabel}`;
        m.set(cellId, {
          cellId,
          personaLabel,
          stepIndex,
          step,
          isActor,
          expectsForActor,
        });
      }
    }
    return m;
  }, [workflow]);

  const openCell = viewCellId ? cellsById.get(viewCellId) ?? null : null;
  const drawerOpen = openCell !== null && viewMode === "drawer";
  const modalOpen = openCell !== null && viewMode === "modal";

  return (
    <>
      <Box style={{ overflow: "auto", marginTop: 4 }}>
        <Box
          style={{
            display: "grid",
            gridTemplateColumns: `160px repeat(${workflow.steps.length}, minmax(150px, 1fr))`,
            gap: "var(--space-2)",
          }}
        >
          {/* corner */}
          <Box />
          {/* step header row */}
          {workflow.steps.map((step, i) => (
            <Box key={step.id} px="2" py="1" title={step.id}>
              <Text size="1" color="gray" style={MONO}>
                {String(i).padStart(2, "0")}
              </Text>
              <Text
                size="1"
                mt="1"
                as="p"
                style={{
                  color: "var(--gray-12)",
                  fontFamily: "var(--font-geist-mono)",
                  fontSize: 10,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {step.id}
              </Text>
              <Text size="1" color="gray" style={{ fontSize: 10 }}>
                {step.kind}
                {step.kind !== "snapshot" ? ` · ${step.actor}` : ""}
              </Text>
            </Box>
          ))}

          {/* one row per persona */}
          {workflow.cast.flatMap((label, rowIndex) => [
            <Box
              key={`label-${label}`}
              px="2"
              py="2"
              style={{ alignSelf: "center" }}
            >
              <Text size="2" weight="medium">
                {label}
              </Text>
            </Box>,
            ...workflow.steps.map((step, stepIndex) => {
              const cellId = `${stepIndex}.${label}`;
              const isActor =
                step.kind !== "snapshot" && step.actor === label;
              return (
                <CellTile
                  key={cellId}
                  cellId={cellId}
                  step={step}
                  isActor={isActor}
                  onClick={() => {
                    setViewCellId(cellId);
                    setViewMode("drawer");
                  }}
                />
              );
            }),
          ])}
        </Box>
      </Box>

      <Drawer.Root
        direction="right"
        open={drawerOpen}
        onOpenChange={(open) => {
          // Drawer's own close (ESC, click outside) clears the cell.
          // But when modal opens, drawerOpen flips to false via
          // viewMode; that path must NOT clear the cell.
          if (!open && viewMode === "drawer") {
            setViewCellId(null);
          }
        }}
      >
        <Drawer.Portal>
          <Drawer.Overlay
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.4)",
              zIndex: 50,
            }}
          />
          <Drawer.Content
            style={{
              position: "fixed",
              top: 0,
              right: 0,
              bottom: 0,
              width: "min(720px, 56vw)",
              background: "white",
              borderLeft: "1px solid var(--gray-a5)",
              boxShadow: "-12px 0 24px rgba(0, 0, 0, 0.18)",
              zIndex: 51,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
            aria-describedby={undefined}
          >
            <Drawer.Title style={{ position: "absolute", left: -9999 }}>
              {openCell
                ? `${openCell.personaLabel} at step ${openCell.stepIndex}`
                : "cell"}
            </Drawer.Title>
            {openCell ? (
              // Wrap in Theme so Radix Themes' CSS variables resolve
              // inside vaul's portal (which escapes the root Theme).
              <Theme
                accentColor="indigo"
                grayColor="slate"
                radius="medium"
                scaling="100%"
                panelBackground="solid"
                style={{ height: "100%", background: "transparent" }}
              >
                <CellDetail
                  key={openCell.cellId}
                  cell={openCell}
                  workflowId={workflow.id}
                  steps={workflow.steps}
                  onZoom={() => setViewMode("modal")}
                />
              </Theme>
            ) : null}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {openCell ? (
        <ScreenshotModal
          open={modalOpen}
          // Closing the modal returns to the drawer (cell still in
          // viewCellId). Re-clicking the cell from the modal-closed
          // state still works.
          onOpenChange={(open) => {
            if (!open) setViewMode("drawer");
          }}
          cell={openCell}
          workflowId={workflow.id}
          steps={workflow.steps}
        />
      ) : null}
    </>
  );
}

// Compact a long path to its last meaningful segment with a leading
// ellipsis. /case-manager/students/<uuid>/amendments → …/amendments.
// Leaves short paths alone. UUID-style trailing segments get further
// truncated to the first 8 chars so they fit a cell.
function compactPath(path: string): string {
  const segs = path.split("/").filter((s) => s.length > 0);
  if (segs.length <= 2) return path;
  const last = segs[segs.length - 1];
  const lastDisplay =
    last.length > 12 ? `${last.slice(0, 8)}…` : last;
  return `…/${lastDisplay}`;
}

function CellTile({
  cellId,
  step,
  isActor,
  onClick,
}: {
  cellId: string;
  step: Step;
  isActor: boolean;
  onClick: () => void;
}) {
  const label = isActor
    ? step.kind === "act"
      ? step.act.name
      : step.kind === "navigate"
        ? compactPath(step.path)
        : ""
    : "—";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`open ${cellId}`}
      style={{
        cursor: "pointer",
        border: "1px dashed var(--gray-a4)",
        borderRadius: "var(--radius-3)",
        background: isActor ? "var(--accent-a2)" : "var(--gray-a1)",
        aspectRatio: "1440 / 900",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--space-2)",
        overflow: "hidden",
      }}
    >
      <Text
        size="1"
        color="gray"
        style={{
          ...MONO,
          textAlign: "center",
          lineHeight: 1.3,
          overflow: "hidden",
          textOverflow: "ellipsis",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
        }}
      >
        {label}
      </Text>
    </div>
  );
}

// Default landing per persona — what they'd see after authentication
// before any explicit navigate happens. Matches the apps/web persona
// router's resolution. Keys are PersonaKind values (workflow labels
// are 1:1 with PersonaKind since the admin/administrator merge).
const PERSONA_HOME: Record<string, string> = {
  administrator: "/admin",
  case_manager: "/case-manager",
  teacher: "/teacher",
  guardian: "/parent",
  specialist: "/specialist",
  auditor: "/audit",
};

// What URL would this persona be at when this step starts? Walk
// backwards from the cell's step looking for the most recent
// `navigate` whose actor matches the persona. For the cell's own
// step, if it's a navigate by this persona, that path wins. Falls
// back to the persona's home landing so cells before any navigate
// still preview something.
function urlForCell(cell: Cell, steps: readonly Step[]): string {
  if (
    cell.step.kind === "navigate" &&
    cell.step.actor === cell.personaLabel
  ) {
    return cell.step.path;
  }
  for (let i = cell.stepIndex - 1; i >= 0; i--) {
    const s = steps[i];
    if (s.kind === "navigate" && s.actor === cell.personaLabel) {
      return s.path;
    }
  }
  return PERSONA_HOME[cell.personaLabel] ?? "/";
}

const WEB_BASE_URL = "http://localhost:3003";

// Set of workflow persona labels we'll preview. Identical to
// PERSONA_HOME's keys and to @iep/domain/rights PersonaKind — the
// admin/administrator divergence went away in the rename. Anything
// not in this set is a workflow-schema bug and surfaces as null
// below; never silently fall back to a bare URL, because that path
// picks up whatever persona the browser's iep_persona cookie says
// and renders the wrong shell.
const KNOWN_PERSONA_LABELS = new Set<string>([
  "administrator",
  "case_manager",
  "teacher",
  "guardian",
  "specialist",
  "auditor",
]);

// Build the iframe src for the persona's view. Returns null when the
// persona label isn't known — callers render a "no preview" placeholder
// rather than load the wrong persona's shell.
//
// The endpoint hit here sets the iep_persona cookie and 302-redirects
// to the route, so the iframe lands on the persona's authenticated
// view. `personaKind` (= workflow label, post-merge) is the input so
// the dashboard survives DB re-seeds with non-deterministic IDs.
function buildPreviewSrc(personaLabel: string, path: string): string | null {
  if (!KNOWN_PERSONA_LABELS.has(personaLabel)) return null;
  const qs = new URLSearchParams({ personaKind: personaLabel, to: path });
  return `${WEB_BASE_URL}/api/session/persona?${qs.toString()}`;
}

function CellDetail({
  cell,
  workflowId: _workflowId,
  steps,
  onZoom,
}: {
  cell: Cell;
  workflowId: string;
  steps: readonly Step[];
  onZoom: () => void;
}) {
  const { step, personaLabel, expectsForActor } = cell;
  const previewPath = urlForCell(cell, steps);
  const previewUrl = buildPreviewSrc(personaLabel, previewPath);
  return (
    <Flex direction="column" style={{ height: "100%" }}>
      {/* Header — persona + step + the path being previewed */}
      <Box
        px="5"
        py="4"
        style={{ borderBottom: "1px solid var(--gray-a3)" }}
      >
        <Flex justify="between" align="start" gap="3">
          <Box style={{ minWidth: 0 }}>
            <Flex align="center" gap="2">
              <Heading size="3" weight="medium">
                {personaLabel}
              </Heading>
              <Badge color="gray" variant="soft" radius="full" size="1">
                step {String(cell.stepIndex).padStart(2, "0")}
              </Badge>
            </Flex>
            <Text size="1" color="gray" as="p" mt="2" style={MONO}>
              {step.id}
            </Text>
            <Text size="1" color="gray" as="p" mt="1" style={MONO}>
              {previewPath}
            </Text>
          </Box>
          <Badge color="indigo" variant="solid" radius="full">
            live
          </Badge>
        </Flex>
      </Box>

      <Box style={{ flex: 1, overflow: "auto", background: "var(--gray-1)" }}>
        {/* Image area: live iframe of apps/web at the persona's URL,
            framed inside a panel for visual separation. */}
        <Box p="5" style={{ paddingBottom: 0 }}>
          <Box
            style={{
              aspectRatio: "1440 / 900",
              overflow: "hidden",
              borderRadius: "var(--radius-4)",
              border: "1px solid var(--gray-a4)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.08)",
              background: "white",
            }}
          >
            {previewUrl ? (
              <iframe
                src={previewUrl}
                title={`${personaLabel} at ${previewPath}`}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  background: "white",
                  display: "block",
                }}
              />
            ) : (
              <Flex
                align="center"
                justify="center"
                style={{ width: "100%", height: "100%" }}
              >
                <Text size="2" color="gray">
                  No preview for persona {personaLabel}.
                </Text>
              </Flex>
            )}
          </Box>
          <Box mt="4">
            <Button
              variant="solid"
              color="indigo"
              size="3"
              style={{ width: "100%" }}
              onClick={onZoom}
              disabled={!previewUrl}
            >
              Open full preview ↗
            </Button>
          </Box>
        </Box>

        <Flex direction="column" gap="4" p="5">
          <Box>
            <Text
              size="1"
              color="gray"
              weight="medium"
              as="p"
              style={{
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              Step spec
            </Text>
            <Card size="2" variant="surface">
              <pre
                style={{
                  margin: 0,
                  fontFamily: "var(--font-geist-mono)",
                  fontSize: 11,
                  lineHeight: 1.55,
                  color: "var(--gray-12)",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  maxHeight: 280,
                  overflow: "auto",
                }}
              >
                {JSON.stringify(step, null, 2)}
              </pre>
            </Card>
          </Box>

          <Box>
            <Text
              size="1"
              color="gray"
              weight="medium"
              as="p"
              style={{
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              Expects targeting {personaLabel} ({expectsForActor.length})
            </Text>
            {expectsForActor.length === 0 ? (
              <Card size="1" variant="surface">
                <Text size="2" color="gray">
                  No expects on this step target {personaLabel}.
                </Text>
              </Card>
            ) : (
              <Flex direction="column" gap="2">
                {expectsForActor.map((e, i) => (
                  <Card key={i} size="1" variant="surface">
                    <Flex align="center" gap="2">
                      <Badge
                        color={
                          e.kind.startsWith("queue") ? "indigo" : "purple"
                        }
                        variant="soft"
                        radius="full"
                        size="1"
                      >
                        {e.kind}
                      </Badge>
                      <Text size="2" style={MONO}>
                        {"queueKind" in e
                          ? e.queueKind
                          : "badgeKind" in e
                            ? e.badgeKind
                            : e.auditVerb}
                      </Text>
                    </Flex>
                  </Card>
                ))}
              </Flex>
            )}
          </Box>

          <Card size="1" variant="surface" style={{ background: "var(--gray-2)" }}>
            <Text size="1" color="gray" as="p">
              The preview above is the live apps/web view as{" "}
              <b>{personaLabel}</b> would see it right now. Click{" "}
              <b>Drive a run</b> on the workflow page to fill this cell
              with a captured screenshot.
            </Text>
          </Card>
        </Flex>
      </Box>
    </Flex>
  );
}

function ScreenshotModal({
  open,
  onOpenChange,
  cell,
  workflowId: _workflowId,
  steps,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cell: Cell;
  workflowId: string;
  steps: readonly Step[];
}) {
  const previewPath = urlForCell(cell, steps);
  const previewUrl = buildPreviewSrc(cell.personaLabel, previewPath);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        maxWidth="none"
        maxHeight="none"
        style={{
          width: "96vw",
          height: "94vh",
          padding: 0,
          background: "white",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          // Higher than the drawer's 51 so this stacks above even if
          // the drawer is somehow still open behind.
          zIndex: 200,
        }}
        aria-describedby={undefined}
      >
        <VisuallyHidden>
          <Dialog.Title>
            {cell.personaLabel} at step {cell.stepIndex} — preview
          </Dialog.Title>
        </VisuallyHidden>

        <Flex
          align="center"
          justify="between"
          px="5"
          py="3"
          style={{
            borderBottom: "1px solid var(--gray-a3)",
            background: "var(--gray-1)",
          }}
        >
          <Flex gap="3" align="center">
            <Heading size="3" weight="medium">
              {cell.personaLabel}
            </Heading>
            <Badge color="gray" variant="soft" radius="full" size="1">
              step {String(cell.stepIndex).padStart(2, "0")}
            </Badge>
            <Text size="1" color="gray" style={MONO}>
              {cell.step.id}
            </Text>
            {previewPath ? (
              <>
                <Separator orientation="vertical" size="1" />
                <Text size="1" color="gray" style={MONO}>
                  {previewPath}
                </Text>
              </>
            ) : null}
          </Flex>
          <Flex gap="2" align="center">
            <Badge color="indigo" variant="solid" radius="full">
              live preview
            </Badge>
            <Dialog.Close>
              <IconButton variant="soft" color="gray" aria-label="Close">
                <span style={{ ...MONO, fontSize: 14 }}>✕</span>
              </IconButton>
            </Dialog.Close>
          </Flex>
        </Flex>

        <Box
          p="4"
          style={{
            flex: 1,
            overflow: "hidden",
            background: "var(--gray-2)",
            display: "flex",
          }}
        >
          {previewUrl ? (
            <Box
              style={{
                flex: 1,
                borderRadius: "var(--radius-4)",
                overflow: "hidden",
                border: "1px solid var(--gray-a4)",
                boxShadow:
                  "0 1px 2px rgba(0,0,0,0.04), 0 12px 32px rgba(0,0,0,0.12)",
                background: "white",
              }}
            >
              <iframe
                src={previewUrl}
                title={`${cell.personaLabel} at ${previewPath}`}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  background: "white",
                  display: "block",
                }}
              />
            </Box>
          ) : (
            <Flex
              direction="column"
              align="center"
              justify="center"
              gap="3"
              p="6"
              style={{ width: "100%", height: "100%" }}
            >
              <Text
                size="6"
                weight="medium"
                style={{ color: "var(--gray-11)" }}
              >
                Persona isn&rsquo;t on a known route yet.
              </Text>
              <Text
                size="2"
                color="gray"
                style={{ maxWidth: 480, textAlign: "center" }}
              >
                No prior <span style={MONO}>navigate</span> step has placed{" "}
                {cell.personaLabel} on a URL by step {cell.stepIndex}.
                Add a navigate step earlier in the workflow to populate
                this preview.
              </Text>
            </Flex>
          )}
        </Box>
      </Dialog.Content>
    </Dialog.Root>
  );
}
