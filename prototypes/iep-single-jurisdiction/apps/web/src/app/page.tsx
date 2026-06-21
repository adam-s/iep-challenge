import type { PersonaKind } from "@iep/domain/rights";
import {
  Badge,
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Text,
} from "@radix-ui/themes";
import { redirect } from "next/navigation";
import { getServices } from "../lib/composition";
import { getCurrentPersona } from "../lib/persona";
import { personaHome } from "../lib/persona-home";
import { enterAs } from "./actions";

// Front door. If a persona cookie is already set, redirect to that
// persona's home. Otherwise show a picker of every seeded persona
// grouped by kind.

interface RoleDescriptor {
  kind: PersonaKind;
  label: string;
  description: string;
}

const ROLES: RoleDescriptor[] = [
  {
    kind: "case_manager",
    label: "Case manager",
    description:
      "Triage every IEP in your scope. Drive ARD prep, notice, and finalization.",
  },
  {
    kind: "teacher",
    label: "Teacher",
    description:
      "Open the caseload you implement. Capture evidence, draft goals, sign minutes.",
  },
  {
    kind: "specialist",
    label: "Specialist",
    description:
      "Evaluations on your queue. Sign REEDs, log assessments, gate transitions.",
  },
  {
    kind: "administrator",
    label: "Administrator",
    description:
      "Read-only signal across every plan in the district. Compliance, not remediation.",
  },
  {
    kind: "guardian",
    label: "Parent / Guardian",
    description:
      "Track your child's plan, decide on consents, see who has accessed records.",
  },
  {
    kind: "auditor",
    label: "Auditor",
    description:
      "Read-only audit log access. Every action across every plan, with citations.",
  },
];

export default async function FrontDoor() {
  const persona = await getCurrentPersona();
  if (persona) {
    redirect(personaHome(persona.kind));
  }

  const services = await getServices();
  const options = await services.directory.listPersonas(services.db);
  const byKind = new Map<PersonaKind, typeof options>();
  for (const o of options) {
    const bucket = byKind.get(o.kind) ?? [];
    bucket.push(o);
    byKind.set(o.kind, bucket);
  }

  return (
    <Box style={{ minHeight: "100vh", background: "var(--color-background)" }}>
      <Flex
        direction="column"
        align="center"
        justify="center"
        gap="9"
        px="6"
        py="9"
        style={{ maxWidth: "960px", margin: "0 auto" }}
      >
        <Flex direction="column" gap="3" align="center">
          <Text
            size="1"
            weight="medium"
            style={{
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--gray-10)",
            }}
          >
            Demo sandbox
          </Text>
          <Heading
            size="8"
            weight="medium"
            align="center"
            style={{ letterSpacing: "-0.015em" }}
          >
            One source of truth.
          </Heading>
          <Text
            size="3"
            color="gray"
            align="center"
            style={{ maxWidth: "44ch" }}
          >
            Each role sees the same plan from the angle that matters to them —
            and the same audit trail underneath. Step into a seat.
          </Text>
        </Flex>

        <Grid columns={{ initial: "1", sm: "2" }} gap="3" width="100%">
          {ROLES.map((role) => {
            const seeded = byKind.get(role.kind) ?? [];
            const principal = seeded[0];
            return (
              <Box
                key={role.kind}
                style={{
                  border: "1px solid var(--gray-4)",
                  borderRadius: "var(--radius-3)",
                  padding: "20px",
                  background: "var(--color-panel-solid)",
                }}
              >
                <Flex direction="column" gap="4" height="100%">
                  <Flex direction="column" gap="2">
                    <Flex align="center" justify="between">
                      <Text size="2" weight="medium">
                        {role.label}
                      </Text>
                      <Badge color="gray" variant="soft" size="1">
                        {seeded.length} seeded
                      </Badge>
                    </Flex>
                    <Text size="2" color="gray">
                      {role.description}
                    </Text>
                  </Flex>
                  <Box style={{ marginTop: "auto" }}>
                    {principal ? (
                      <form
                        action={async () => {
                          "use server";
                          await enterAs(principal.personId);
                        }}
                      >
                        <Button
                          type="submit"
                          variant="soft"
                          size="2"
                          style={{ width: "100%" }}
                        >
                          Enter as {principal.displayName}
                        </Button>
                      </form>
                    ) : (
                      <Button
                        variant="soft"
                        size="2"
                        disabled
                        style={{ width: "100%" }}
                      >
                        No seeded {role.label.toLowerCase()}
                      </Button>
                    )}
                  </Box>
                </Flex>
              </Box>
            );
          })}
        </Grid>

        <Flex
          direction="row"
          justify="between"
          align="center"
          width="100%"
          pt="5"
          style={{ borderTop: "1px solid var(--gray-4)" }}
        >
          <Text size="1" color="gray">
            All data is seeded fixtures. Student names are fictional.
          </Text>
          <Text size="1" color="gray">
            {options.length} active role assignments
          </Text>
        </Flex>
      </Flex>
    </Box>
  );
}
