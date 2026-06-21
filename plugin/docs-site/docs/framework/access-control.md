---
title: Access control
description: Plugin-contributed vocabulary, graph validation, and policy enforcement.
sidebar_position: 7
---

# Access control

Access control is modeled as **plugin-contributed vocabulary** plus
**policy evaluation at the server-action boundary**. The host
validates the vocabulary graph at boot, evaluates policies at call
time, and writes denials to a framework-owned audit channel.

## The four-stage ladder

Authorization is a four-stage ladder:

1. **Identify the principal.** Who is calling? The host resolves the
   acting persona from the request context.
2. **Check role.** Does the principal have the right persona kind?
3. **Check relationship to the target.** Does the principal stand in
   the right relationship to the resource? (e.g. "is this teacher
   assigned to this student?")
4. **Record the attempt.** Write an audit row, success or failure.

Every server action declares its access posture — an explicit "open
with reason" is a posture; missing is not.

## Contribution model

Plugins and modules contribute access-control vocabulary through
their manifest:

| Contribution | Names |
| --- | --- |
| `personaKinds` | Allowed persona shapes (admin, teacher, parent, …). |
| `nodeKinds` | The resource shapes the policy graph reasons over. |
| `predicates` | Boolean functions over a target bag and principal. |
| `edgeProjections` | How a target bag projects edges in the graph. |
| `policies` | Composable boolean expressions over predicates. |

The host merges all contributions into the `AccessControlRegistry`
before activation and validates the resulting graph: no dangling
predicate refs, every policy resolves, every target-shape path the
policy expression touches exists.

## Enforcement model

A named-policy server action runs through the access-control stage
before the handler:

```text
1. validateInput(raw)
2. resolve deps
3. normalize → target bag
4. resolve acting principal
5. evaluate named policy(target, principal)
       ├─ allow → continue
       └─ deny  → framework writes denial audit, throws
6. handler
```

Steps 1–5 are framework-owned. The plugin author writes `handler`
(and `normalize` when needed); the host owns every other step.

## Open posture

An action can declare `{ kind: "open", reason: "..." }` when access
control is intentionally not applicable. The reason is part of the
action's audit posture and must be a non-empty string. "Open by
accident" is not a valid posture.

## The three-point invariant

A legal floor is a **three-point invariant**:

1. The **domain guard** (the state-machine guard or policy
   expression) — the legal floor.
2. The **server-action validator** — what the API will accept.
3. The **UI gate** — what the user can click.

All three should agree. A stricter UI than action policy, or a
stricter action policy than the domain guard, is a permission bug
waiting to surface. The cure is **one source of truth** — the
resolved config — that all three layers consult.

When they cannot align, document the divergence with a reason. Silent
disagreement is what landed the team in trouble the last time the
guard, the validator, and the gate drifted apart.

## Config-first

Roles, predicates, and policies are **configuration**, not code.
Plugin code declares the schema shape via `contributes.sections`; the
host's layered config supplies the values; the merger's `.floor()`
enforcement keeps a federal/state baseline inviolable downstream.
Adding a new role or tightening a policy for a deployment is a YAML
change, not a code change.

If you find yourself reaching for an inline persona check, a
hand-rolled `if (persona.kind !== "admin")` allowlist, or a
string-keyed permission that does not appear in config — that is the
moment the framework's seam is missing. Both are escalations, not
shortcuts.

## Denials are audit signal

Denied attempts are first-class audit signal. The same correlation
id that threads a cross-plugin call chain through audit threads
through denial records too — so "what did this user try to do that
they could not?" is a queryable trace, not a forensic
reconstruction.

## Reference

- [Server actions](./server-actions.md) — the boundary the policy
  enforces at.
- [Audit](./audit.md) — denial row shape and correlation id.
- [Generated reference graph](../reference/generated/reference-graph.generated.md)
- [Generated plugin inventory](../reference/generated/plugin-inventory.generated.md)
