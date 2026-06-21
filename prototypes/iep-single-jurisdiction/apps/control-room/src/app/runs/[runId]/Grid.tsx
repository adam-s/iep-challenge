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
import type { SerializedViewModel } from "./page";
import type { Cell } from "./view-model";
import type { AgreementMismatch } from "../../../lib/wire";

function formatMismatch(m: AgreementMismatch): string {
  switch (m.kind) {
    case "queue-missing-in-rendered":
      return `queue missing in rendered: ${m.queueKind} ${m.subjectId}`;
    case "queue-extra-in-rendered":
      return `queue extra in rendered: ${m.queueKind} ${m.subjectId}`;
    case "badge-missing-in-rendered":
      return `badge missing in rendered: ${m.badgeKind} ${m.subjectId}`;
    case "badge-extra-in-rendered":
      return `badge extra in rendered: ${m.badgeKind} ${m.subjectId}`;
    case "focus-mode-absence":
      return `focus-mode absence (info): ${m.queueKind} ${m.subjectId}`;
    case "console-error":
      return `console error: ${m.message}`;
  }
}

// Persona × step grid. Server component (page.tsx) hands in a
// pre-built view model; this component handles cell rendering + the
// vaul Drawer that opens on click.

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

export function Grid({ viewModel }: { viewModel: SerializedViewModel }) {
  // viewCellId — the cell the user activated (drawer OR modal).
  // viewMode — which surface is currently visible for that cell.
  // When the modal opens we set viewMode="modal", which closes the
  // drawer so the two surfaces don't stack visually. Closing the
  // modal returns to "drawer". Closing the drawer clears the cell.
  // Same pattern as PreviewGrid.tsx on the workflow detail page.
  const [openCellId, setOpenCellId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"drawer" | "modal">("drawer");

  // Rebuild the cellId → Cell lookup from the serialized cells array
  // (the server component dropped the Map before serializing).
  const cellById = useMemo(() => {
    const m = new Map<string, Cell>();
    for (const row of viewModel.cells) for (const c of row) m.set(c.cellId, c);
    return m;
  }, [viewModel.cells]);

  const openCell = openCellId ? cellById.get(openCellId) ?? null : null;
  const drawerOpen = openCell !== null && viewMode === "drawer";
  const modalOpen = openCell !== null && viewMode === "modal";

  return (
    <>
      <Box
        style={{
          // The grid: one column per step, with a left rail for persona
          // labels. The header row holds the step labels.
          display: "grid",
          gridTemplateColumns: `200px repeat(${viewModel.stepIds.length}, minmax(200px, 1fr))`,
          gap: "var(--space-2)",
          alignItems: "stretch",
        }}
      >
        {/* corner */}
        <Box />
        {/* step header row */}
        {viewModel.stepIds.map((stepId, i) => (
          <Box key={stepId} px="2" py="1">
            <Text size="1" color="gray" style={MONO}>
              {String(i).padStart(2, "0")}
            </Text>
            <Text
              size="1"
              as="p"
              style={{ ...MONO, color: "var(--gray-12)", marginTop: 2 }}
            >
              {stepId}
            </Text>
          </Box>
        ))}

        {/* one row per persona */}
        {viewModel.personaLabels.flatMap((label, rowIndex) => [
          // persona-label rail cell
          <Box key={`label-${label}`} px="2" py="2" style={{ alignSelf: "center" }}>
            <Text size="2" weight="medium">
              {label}
            </Text>
          </Box>,
          // cells in this row
          ...viewModel.cells[rowIndex].map((cell) => (
            <CellTile
              key={cell.cellId}
              cell={cell}
              onClick={() => {
                setOpenCellId(cell.cellId);
                setViewMode("drawer");
              }}
            />
          )),
        ])}
      </Box>

      <Drawer.Root
        direction="right"
        open={drawerOpen}
        onOpenChange={(open) => {
          // Drawer's own close (ESC, click outside) clears the cell.
          // But when modal opens, drawerOpen flips to false via
          // viewMode; that path must NOT clear the cell.
          if (!open && viewMode === "drawer") {
            setOpenCellId(null);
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
              {openCell ? `${openCell.personaLabel} at step ${openCell.stepIndex}` : "cell"}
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
          // openCellId). Closing the drawer (next tick) clears the cell.
          onOpenChange={(open) => {
            if (!open) setViewMode("drawer");
          }}
          cell={openCell}
        />
      ) : null}
    </>
  );
}

function CellTile({
  cell,
  onClick,
}: {
  cell: Cell;
  onClick: () => void;
}) {
  const isEmpty = cell.kind === "empty";
  const isNoChange = cell.kind === "no-change";
  // Diff-aware border. In diff mode, indigo means "this cell changed
  // vs. baseline" — wins over the gray-a4 default so the eye is drawn
  // to deltas. Red still wins over indigo (a regression is louder
  // than a state change).
  const isChangedVsBaseline =
    cell.diff !== undefined && !cell.diff.same;
  const borderColor =
    cell.tone === "warn"
      ? "var(--red-a6)"
      : isChangedVsBaseline
        ? "var(--indigo-a6)"
        : isEmpty
          ? "var(--gray-a3)"
          : "var(--gray-a4)";
  const tint =
    cell.tone === "warn"
      ? "inset 0 0 0 2px var(--red-a3)"
      : isChangedVsBaseline
        ? "inset 0 0 0 2px var(--indigo-a3)"
        : undefined;

  return (
    <div
      role="button"
      tabIndex={isEmpty ? -1 : 0}
      onClick={isEmpty ? undefined : onClick}
      onKeyDown={
        isEmpty
          ? undefined
          : (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
      }
      aria-label={`open ${cell.personaLabel} at step ${cell.stepIndex}`}
      aria-disabled={isEmpty}
      style={{
        cursor: isEmpty ? "default" : "pointer",
        border: `1px solid ${borderColor}`,
        borderRadius: "var(--radius-3)",
        background: "var(--color-panel-solid)",
        boxShadow: tint,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        minHeight: 160,
      }}
    >
      {isEmpty ? (
        <Flex
          align="center"
          justify="center"
          style={{ flex: 1, padding: "var(--space-4)" }}
        >
          <Text size="1" color="gray" style={MONO}>
            not captured
          </Text>
        </Flex>
      ) : (
        <Box
          style={{
            position: "relative",
            background: "var(--gray-3)",
            // Viewport-aspect framing — 1440×900 = 1.6.
            aspectRatio: "1440 / 900",
            overflow: "auto",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cell.jpgUrl}
            alt=""
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              // Inherited thumbnail (no-change): dim it so the operator
              // can tell at a glance that this step didn't change the
              // persona's view.
              opacity: isNoChange ? 0.45 : 1,
              filter: isNoChange ? "grayscale(0.4)" : undefined,
            }}
          />
          <Box
            style={{
              position: "absolute",
              top: 6,
              right: 6,
              zIndex: 1,
            }}
          >
            <AgreementChip tone={cell.tone} count={cell.mismatchCount} />
          </Box>
          {isChangedVsBaseline ? (
            <Box
              style={{
                position: "absolute",
                top: 6,
                left: 6,
                zIndex: 1,
              }}
            >
              <Badge color="indigo" variant="solid" radius="full" size="1">
                Δ
              </Badge>
            </Box>
          ) : null}
          {isNoChange ? (
            <Box
              style={{
                position: "absolute",
                left: 6,
                bottom: 6,
                zIndex: 1,
                padding: "2px 6px",
                borderRadius: "var(--radius-2)",
                background: "var(--gray-a11)",
                color: "var(--gray-1)",
                fontFamily: "var(--font-geist-mono)",
                fontSize: 10,
                letterSpacing: "0.04em",
              }}
            >
              ↻ same as step {String(cell.referencesStepIndex ?? 0).padStart(2, "0")}
            </Box>
          ) : null}
        </Box>
      )}
    </div>
  );
}

function AgreementChip({
  tone,
  count,
}: {
  tone: Cell["tone"];
  count: number;
}) {
  if (tone === "ok") {
    return (
      <Badge color="green" variant="solid" radius="full" size="1">
        ✓
      </Badge>
    );
  }
  if (tone === "warn") {
    return (
      <Badge color="red" variant="solid" radius="full" size="1">
        ✗ {count}
      </Badge>
    );
  }
  return null;
}

function CellDetail({
  cell,
  onZoom,
}: {
  cell: Cell;
  onZoom: () => void;
}) {
  const snapshot = cell.snapshot;
  const isNoChange = cell.kind === "no-change";
  const statusBadge =
    isNoChange ? (
      <Badge color="gray" variant="soft" radius="full">
        ↻ unchanged since step{" "}
        {String(cell.referencesStepIndex ?? 0).padStart(2, "0")}
      </Badge>
    ) : cell.tone === "warn" ? (
      <Badge color="red" variant="solid" radius="full">
        ✗ {cell.mismatchCount} mismatch{cell.mismatchCount === 1 ? "" : "es"}
      </Badge>
    ) : cell.tone === "ok" ? (
      <Badge color="green" variant="solid" radius="full">
        ✓ derived ≡ rendered
      </Badge>
    ) : null;

  return (
    <Flex direction="column" style={{ height: "100%" }}>
      {/* Header — persona + step + step id. Mirrors the workflow
          PreviewGrid drawer header so the two surfaces feel like
          the same room. */}
      <Box px="5" py="4" style={{ borderBottom: "1px solid var(--gray-a3)" }}>
        <Flex justify="between" align="start" gap="3">
          <Box style={{ minWidth: 0 }}>
            <Flex align="center" gap="2">
              <Heading size="3" weight="medium">
                {cell.personaLabel}
              </Heading>
              <Badge color="gray" variant="soft" radius="full" size="1">
                step {String(cell.stepIndex).padStart(2, "0")}
              </Badge>
            </Flex>
            <Text size="1" color="gray" as="p" mt="2" style={MONO}>
              {cell.stepId}
            </Text>
          </Box>
          {statusBadge}
        </Flex>
      </Box>

      {cell.diff ? (
        <Box
          px="5"
          py="3"
          style={{
            borderBottom: "1px solid var(--gray-a3)",
            background: cell.diff.same ? "var(--gray-2)" : "var(--indigo-2)",
          }}
        >
          <Flex justify="between" align="center" gap="3" wrap="wrap">
            {cell.diff.same ? (
              <Flex gap="2" align="center">
                <Badge color="green" variant="soft" radius="full">
                  ↻ unchanged vs baseline
                </Badge>
                <Text size="1" color="gray">
                  no signal flipped for this cell
                </Text>
              </Flex>
            ) : (
              <Flex gap="2" align="center" wrap="wrap">
                <Badge color="indigo" variant="solid" radius="full">
                  Δ changed vs baseline
                </Badge>
                {cell.diff.reasons.map((r) => (
                  <Badge
                    key={r}
                    color={r === "console" ? "red" : "indigo"}
                    variant="soft"
                    radius="full"
                  >
                    {r}
                  </Badge>
                ))}
              </Flex>
            )}
          </Flex>
        </Box>
      ) : null}

      <Box style={{ flex: 1, overflow: "auto", background: "var(--gray-1)" }}>
        {/* Image area: thumbnail framed inside a panel — same pattern
            as the workflow drawer's iframe frame. */}
        <Box p="5" style={{ paddingBottom: 0 }}>
          <Box
            style={{
              aspectRatio: "1440 / 900",
              overflow: "hidden",
              borderRadius: "var(--radius-4)",
              border: "1px solid var(--gray-a4)",
              boxShadow:
                "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.08)",
              background: "white",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cell.jpgUrl}
              alt={`${cell.personaLabel} at step ${cell.stepIndex}`}
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top",
                opacity: isNoChange ? 0.55 : 1,
                filter: isNoChange ? "grayscale(0.3)" : undefined,
              }}
            />
          </Box>
          <Box mt="4">
            <Button
              variant="solid"
              color="indigo"
              size="3"
              style={{ width: "100%" }}
              onClick={onZoom}
            >
              {isNoChange
                ? `Open full screenshot from step ${String(
                    cell.referencesStepIndex ?? 0,
                  ).padStart(2, "0")} ↗`
                : "Open full screenshot ↗"}
            </Button>
          </Box>
        </Box>

        {snapshot ? (
          <Flex direction="column" gap="4" p="5">
            {snapshot.kind === "changed" &&
            snapshot.agreement.mismatches.length > 0 ? (
              <Box>
                <SectionEyebrow>
                  Mismatches ({snapshot.agreement.mismatches.length})
                </SectionEyebrow>
                <Flex direction="column" gap="2">
                  {snapshot.agreement.mismatches.map((m, i) => (
                    <Card key={i} size="1" variant="surface">
                      <Text
                        size="1"
                        color={m.kind === "focus-mode-absence" ? "gray" : "red"}
                        style={MONO}
                        as="p"
                      >
                        {formatMismatch(m)}
                      </Text>
                    </Card>
                  ))}
                </Flex>
              </Box>
            ) : null}

            {snapshot.kind === "no-change" ? (
              <Card size="1" variant="surface" style={{ background: "var(--gray-2)" }}>
                <Text size="2" color="gray" as="p">
                  Derived hash matched step{" "}
                  {String(snapshot.referencesStepIndex).padStart(2, "0")}.
                  Rendered DOM + agreement check skipped to save snapshot
                  cost. Per-persona expects still evaluated against
                  derived.
                </Text>
              </Card>
            ) : null}

            {cell.expects && cell.expects.forActor.length > 0 ? (
              <Box>
                <SectionEyebrow>
                  Expects for {cell.personaLabel} ({cell.expects.forActor.length})
                </SectionEyebrow>
                <Flex direction="column" gap="2">
                  {cell.expects.forActor.map((r, i) => (
                    <Card key={i} size="1" variant="surface">
                      <Flex align="center" gap="2">
                        <Text
                          size="1"
                          color={r.passed ? "green" : "red"}
                          weight="bold"
                        >
                          {r.passed ? "✓" : "✗"}
                        </Text>
                        <Text size="2" style={MONO}>
                          {r.kind} · {r.marker}
                        </Text>
                        {!r.passed ? (
                          <Text
                            size="1"
                            color="gray"
                            style={{ marginLeft: "auto", ...MONO }}
                          >
                            observed: [{r.observedMarkers.join(", ") || "—"}]
                          </Text>
                        ) : null}
                      </Flex>
                    </Card>
                  ))}
                </Flex>
              </Box>
            ) : null}

            <Box>
              <SectionEyebrow>Derived view</SectionEyebrow>
              <Card size="2" variant="surface">
                <JsonPre value={snapshot.derived} />
              </Card>
            </Box>

            {cell.diff &&
            cell.diff.reasons.includes("derived") &&
            cell.diff.baselineSnapshot ? (
              <Box>
                <SectionEyebrow>Baseline derived view</SectionEyebrow>
                <Card size="2" variant="surface" style={{ background: "var(--indigo-2)" }}>
                  <JsonPre value={cell.diff.baselineSnapshot.derived} />
                </Card>
              </Box>
            ) : null}

            {snapshot.kind === "changed" ? (
              <Box>
                <SectionEyebrow>Rendered view</SectionEyebrow>
                <Card size="2" variant="surface">
                  <JsonPre value={snapshot.rendered} />
                </Card>
              </Box>
            ) : null}
          </Flex>
        ) : null}
      </Box>

    </Flex>
  );
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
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
      {children}
    </Text>
  );
}

function JsonPre({ value }: { value: unknown }) {
  return (
    <pre
      style={{
        margin: 0,
        fontFamily: "var(--font-geist-mono)",
        fontSize: 11,
        lineHeight: 1.55,
        color: "var(--gray-12)",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        maxHeight: 320,
        overflow: "auto",
      }}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

// Full-screen screenshot viewer. Opens from the drawer button so the
// snapshot can be read at the captured viewport (1440 wide) without
// the drawer's column squeezing it. The image renders at its native
// resolution and the container scrolls in both axes — the operator
// can drag/scroll to inspect anywhere in the captured page.
function ScreenshotModal({
  open,
  onOpenChange,
  cell,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cell: Cell;
}) {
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
            {cell.personaLabel} at step {cell.stepIndex} — full screenshot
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
              {cell.stepId}
            </Text>
            {cell.snapshot?.kind === "changed" ? (
              <>
                <Separator orientation="vertical" size="1" />
                <Text size="1" color="gray" style={MONO}>
                  {cell.snapshot.url}
                </Text>
              </>
            ) : null}
          </Flex>
          <Flex gap="2" align="center">
            <Badge color="indigo" variant="solid" radius="full">
              full screenshot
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
          <Box
            style={{
              flex: 1,
              borderRadius: "var(--radius-4)",
              overflow: "auto",
              border: "1px solid var(--gray-a4)",
              boxShadow:
                "0 1px 2px rgba(0,0,0,0.04), 0 12px 32px rgba(0,0,0,0.12)",
              background: "white",
            }}
          >
            {/* Native-sized image — no width constraint so the container
                scrolls when the capture is wider than the modal. */}
            <Box style={{ width: "max-content", minWidth: "100%" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cell.jpgUrl}
                alt={`${cell.personaLabel} at step ${cell.stepIndex} — full screenshot`}
                style={{
                  display: "block",
                  imageRendering: "auto",
                }}
              />
            </Box>
          </Box>
        </Box>
      </Dialog.Content>
    </Dialog.Root>
  );
}
