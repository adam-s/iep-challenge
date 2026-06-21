"use client";

import { Box, Button, Flex, Text } from "@radix-ui/themes";
import Link from "next/link";
import { useActionState } from "react";
import { driveRunAction, type DriveRunState } from "./actions";

const MONO = { fontFamily: "var(--font-geist-mono)" } as const;

// One-click run driver. Posts to driveRunAction (server action) which
// spawns `pnpm --filter control-room run-workflow <id>` and parses the
// resulting runId from stdout. Replaces the "copy this CLI command"
// hint that previously made the GUI dependent on shell access.

export function DriveRunButton({ workflowId }: { workflowId: string }) {
  const bound = driveRunAction.bind(null, workflowId);
  const [state, formAction, pending] = useActionState<DriveRunState, FormData>(
    bound,
    undefined,
  );

  if (state?.ok) {
    return (
      <Flex direction="column" gap="2">
        <Box
          p="3"
          style={{
            background: "#eaf7f0",
            border: "1px solid #b6e2c5",
            borderRadius: 8,
            color: "#1f6b3a",
          }}
        >
          <Text size="2" weight="medium">
            Run captured.
          </Text>
          <Text size="1" as="p" mt="1" style={MONO}>
            {state.runId}
          </Text>
        </Box>
        <Link
          href={`/runs/${state.runId}?wf=${encodeURIComponent(state.workflowId)}`}
          style={{ textDecoration: "none" }}
        >
          <Button color="indigo" size="3" style={{ width: "100%" }}>
            Open the grid →
          </Button>
        </Link>
      </Flex>
    );
  }

  return (
    <form action={formAction}>
      <Flex direction="column" gap="2">
        <Button
          type="submit"
          disabled={pending}
          color="indigo"
          size="3"
          style={{ width: "100%" }}
        >
          {pending ? "Driving run… (this can take a minute)" : "Drive a run"}
        </Button>
        {state && !state.ok ? (
          <Box
            p="3"
            style={{
              background: "#fbeeea",
              border: "1px solid #f0c4b8",
              borderRadius: 8,
              color: "#7a2b18",
            }}
          >
            <Text size="2" weight="medium">
              Couldn&rsquo;t drive the run.
            </Text>
            <Text size="1" as="p" mt="1" style={MONO}>
              {state.error}
            </Text>
          </Box>
        ) : (
          <Text size="1" color="gray">
            Spawns the CLI in the background, restores the fixture DB,
            starts apps/web (or reuses one with IEP_WEB_SKIP_SPAWN=true),
            and walks every step.
          </Text>
        )}
      </Flex>
    </form>
  );
}
