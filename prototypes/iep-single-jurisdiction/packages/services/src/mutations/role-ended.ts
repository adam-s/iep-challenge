import { roleEndSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// End an active role grant. Authorization runs through rights.canPerform
// with the rights-graph since "ending a grant" is gated by who can manage
// roles on the grant's scope — not by a static persona-kind allowlist.

type RoleEndedServices = Pick<Services, "db" | "audit" | "roleGrants" | "rights">;

type RoleEndedOutput = {
  grantId: string;
  personId: string;
  role: string;
  scopeKind: string;
  scopeId: string | null;
  before: unknown;
  after: unknown;
};

export const roleEndedMutation: MutationDefinition<
  typeof roleEndSchema,
  RoleEndedOutput,
  RoleEndedServices
> = {
  name: "role.ended",
  schema: roleEndSchema,
  policy: [], // rights.canPerform decides

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      { kind: "role.end", grantId: input.id },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const before = await services.roleGrants.get(tx, input.id);
    if (!before) throw new Error("grant not found");

    const after = await services.roleGrants.end(tx, input.id);
    return {
      grantId: input.id,
      personId: before.personId,
      role: before.role,
      scopeKind: before.scopeKind,
      scopeId: before.scopeId,
      before,
      after,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "role.ended",
      resourceKind: "person",
      resourceId: output.personId,
      before: output.before,
      after: output.after,
      metadata: {
        grantId: output.grantId,
        role: output.role,
        scopeKind: output.scopeKind,
        scopeId: output.scopeId,
      },
    },
  ],
};
