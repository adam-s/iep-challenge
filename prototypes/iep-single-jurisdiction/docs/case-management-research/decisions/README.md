# Architecture Decision Records

Each ADR captures one architecture decision for the Texas SPED case-management system, grounded in the obligation catalog and synthesis layer. The format and dual-gate policy are defined below.

## Dual-gate policy

An ADR can be written only when:

1. **Every obligation cited by the ADR is `verified-against-primary`** in [../obligations.md](../obligations.md) (status flipped from `extracted` to `verified-against-primary` with operative quote)
2. **The relevant interaction-map synthesis is drafted** in [../synthesis/](../synthesis/) (for cross-obligation ADRs)

For self-contained obligations, within-cluster ADRs are allowed during Phase A. For cross-cutting obligations, ADRs are deferred to end of Phase A or until the interaction map is drafted.

## Template

```markdown
# ADR-NNNN: <Decision title>

## Context

The question and why it has to be answered now. What problem this ADR solves.

## Constraints (obligations)

- [OBL-NNN](../obligations.md#obl-nnn): <title> (verified-against-primary)
- [OBL-MMM](../obligations.md#obl-mmm): <title> (verified-against-primary)
- Ambiguity refs ([AMB-PPP](../synthesis/ambiguity-resolution-log.md)) — what this ADR resolves vs leaves flexible

## Alternatives considered

1. **<Alternative A>:** trade-offs (what it enables, what it costs)
2. **<Alternative B>:** trade-offs
3. **<Alternative C>:** trade-offs

## Decision

The chosen approach, with the reasoning that ties it to the obligations.

## Consequences

- What this enables (downstream surfaces unblocked)
- What this forecloses (alternative architectures now harder)
- Migration cost if this decision proves wrong

## Failure modes

- What goes wrong if the obligations were misread
- What goes wrong at scale / at edge cases
- What goes wrong if this decision interacts badly with future ADRs

## References

- Synthesis notes that supported this decision
- Spec section ([temp/texas-funcational-product/case-management.md](../../../temp/texas-funcational-product/case-management.md)) this ADR addresses
- Implementation surfaces in [prototypes/iep-case-management](../../../prototypes/iep-case-management/)
```

## Index

| ID | Title | Status | Gated by |
| --- | --- | --- | --- |
| [ADR-0000](0000-research-methodology.md) | Research methodology | adopted | — |

_(more populated as gates pass)_

## Status values

- `proposed` — drafted, in review
- `adopted` — accepted, governing architecture
- `superseded` — replaced by a later ADR (link forward)
- `withdrawn` — abandoned, with rationale
