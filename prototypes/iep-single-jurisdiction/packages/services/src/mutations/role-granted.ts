import { roleGrantSchema } from "@iep/domain/forms";
import type { EmitAuditInput, NewRoleAssignment } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Grant a role to a person on a scope. Authorization runs through
// rights.canPerform with the rights-graph since "granting" is gated by
// who can manage roles on the target scope — not by a static persona-
// kind allowlist.

type RoleGrantedServices = Pick<Services, "db" | "audit" | "roleGrants" | "rights">;

type RoleGrantedOutput = {
  grantId: string;
  personId: string;
  role: string;
  scopeKind: string;
  scopeId: string | null;
  grant: unknown;
};

export const roleGrantedMutation: MutationDefinition<
  typeof roleGrantSchema,
  RoleGrantedOutput,
  RoleGrantedServices
> = {
  name: "role.granted",
  schema: roleGrantSchema,
  policy: [], // rights.canPerform decides

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      { kind: "role.grant", targetPersonId: input.personId },
      { edges },
    );
    if (!decision.ok) {
      throw new Error("not authorized — administrator role required");
    }

    const row: NewRoleAssignment = {
      personId: input.personId,
      role: input.role,
      scopeKind: input.scopeKind,
      scopeId: input.scopeId,
      startAt: input.startAt ? new Date(input.startAt) : null,
      endAt: input.endAt ? new Date(input.endAt) : null,
    };

    try {
      const grant = await services.roleGrants.create(tx, row);
      return {
        grantId: grant.id,
        personId: input.personId,
        role: grant.role,
        scopeKind: grant.scopeKind,
        scopeId: grant.scopeId,
        grant,
      };
    } catch (err) {
      throw new Error(classifyCreateError(err));
    }
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "role.granted",
      resourceKind: "person",
      resourceId: output.personId,
      after: output.grant,
      metadata: {
        role: output.role,
        scopeKind: output.scopeKind,
        scopeId: output.scopeId,
        grantId: output.grantId,
      },
    },
  ],
};

function classifyCreateError(err: unknown): string {
  const code = (err as { code?: string }).code;
  const constraint = (err as { constraint_name?: string }).constraint_name;
  if (code === "23505") {
    return "A grant with this person + role + scope + start_at already exists. End the existing grant or pick a different scope.";
  }
  if (code === "23514") {
    if (constraint === "role_assignments_scope_id_required") {
      return "scope_id is required unless scope_kind is district.";
    }
    if (constraint === "role_assignments_temporal_validity") {
      return "start_at must be on or before end_at.";
    }
    return "The grant violates a data-integrity constraint.";
  }
  if (code === "23503") {
    return "The referenced person no longer exists.";
  }
  return "Could not create the grant. Check the server log for details.";
}
