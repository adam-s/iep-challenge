import { Badge, Flex, Text } from "@radix-ui/themes";

// Body content for a persona's not-yet-authored landing. Lives inside
// the persona's shell (AppShell or FamilyShell), under a PageHeader.

interface PersonaStubBodyProps {
  batchLabel: string;
  next: string;
}

export function PersonaStubBody({ batchLabel, next }: PersonaStubBodyProps) {
  return (
    <div className="px-5 py-8 md:px-8 md:py-10">
      <div
        className="mx-auto max-w-2xl rounded-lg p-6 md:p-8"
        style={{
          border: "1px solid var(--shell-hairline)",
          background: "#ffffff",
        }}
      >
        <Flex direction="column" gap="3">
          <Badge color="indigo" variant="soft" size="1">
            {batchLabel}
          </Badge>
          <Text size="3" style={{ color: "var(--shell-ink)" }}>
            The persona cookie is set and route gates are wired. This
            surface ships in {next}.
          </Text>
          <Text size="2" style={{ color: "var(--shell-muted)" }}>
            Use the sidebar or the &quot;Switch persona&quot; link at the
            bottom of the nav to move around.
          </Text>
        </Flex>
      </div>
    </div>
  );
}
