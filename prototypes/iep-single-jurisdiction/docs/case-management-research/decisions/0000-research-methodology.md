# ADR-0000: Research methodology

**Status:** adopted

## Context

The architecture for [prototypes/iep-case-management](../../../prototypes/iep-case-management/) must be defensible. Every architectural choice should reference a real obligation in a real regulatory source — not the author's intuition, not the existing product spec, and not any single TEA guidance document treated as if it were law. This ADR formalizes the methodology by which the research that informs architecture is conducted.

The methodology is required because:

- The regulatory surface is large (federal + state, statute + regulation + admin code + guidance + court precedent + monitoring framework). Without a methodology, the research drifts toward whichever source is easiest to read first.
- Sources at different authority levels disagree. Without an explicit authority hierarchy, the architecture risks enforcing TEA monitoring conventions as if they were statutory requirements, or under-enforcing statutory requirements because the TEA guidance is silent.
- Many sources are synthesis sources (TEA guides, parent-advocacy materials, the existing product spec) that summarize primary law. Without a status discipline distinguishing "extracted from synthesis" from "verified against primary law," the obligation catalog appears more authoritative than it is.
- Without a per-source template and quality bar, analytical notes drift in depth and shape, and downstream synthesis becomes harder.

## Constraints

- No specific OBL-### tuples constrain this decision (this is the meta-decision that governs how all other ADRs are constructed).
- Quality bar set by [methodology.md](../methodology.md#quality-bar): every claim cites a source or is explicitly tagged as judgment.

## Alternatives considered

1. **No methodology — read sources as they come up.** Lowest overhead, fastest first results. Failure mode: research becomes uncited prose; later ADRs are not defensible; rework when an obligation is challenged.
2. **Methodology limited to citation discipline only.** Cite every claim, but otherwise no source-authority hierarchy, no obligation tuple schema, no per-source template. Better than no methodology, but synthesis still drifts because sources at different levels are treated as equivalent.
3. **Full methodology (the chosen approach).** Source-authority hierarchy + obligation tuple schema + per-source template + synthesis cadence + ADR dual-gate policy. Highest upfront cost; lowest rework cost; defensible end-state.

## Decision

Adopt the full methodology as documented in [../methodology.md](../methodology.md). Specifically:

1. **Source-authority hierarchy** (9 layers, statute through competitive product analysis). When sources conflict, higher-authority sources win; the contradiction is logged in [../synthesis/contradictions-catalog.md](../synthesis/contradictions-catalog.md).
2. **Obligation tuple schema** with explicit `Status` field (`extracted` → `verified-against-primary` → `challenged` / `superseded`). Status is promoted only after primary source is located and the operative language is quoted.
3. **Per-source analytical note template** with 11 required sections. Each note follows the same shape so synthesis across sources is mechanical.
4. **Synthesis cadence**: interleaved synthesis notes after each cluster + one consolidation synthesis at the end of Phase A.
5. **ADR dual-gate**: an ADR can only be written when (a) all cited obligations are `verified-against-primary` and (b) the relevant interaction synthesis is drafted.
6. **Running logs**: ambiguity-resolution log, contradictions catalog, definitions glossary — updated continuously, not at the end.
7. **Legal-review scheduling**: end of Phase A and end of Phase B.

## Consequences

**What this enables:**

- Every subsequent ADR can be checked against a defensible obligation set.
- Sources can be added or replaced without invalidating downstream analysis (only the tuples that cited them need re-verification).
- Cross-state expansion later requires extending the corpus inventory and the obligation catalog, not rewriting the methodology.
- The research output is reviewable by a Texas SPED attorney or auditor in roughly the form they would expect: cite-or-claim discipline, primary-source priority, explicit status of each obligation.

**What this forecloses:**

- Fast intuition-driven architecture. Every decision now requires obligation backing.
- ADRs based on synthesis-only obligations (the dual-gate prevents this).
- Silently resolving ambiguities. Every ambiguity is logged with explicit triage.

**Migration cost if this decision proves wrong:**

- Low. The methodology produces structured artifacts (tuples, notes, running logs) that survive a methodology change. Worst case: a future ADR could relax the dual-gate, but the artifacts produced under the strict gate remain valid.

## Failure modes

- **Methodology becomes ceremonial.** Analysts write the 11 sections but the content is shallow. Mitigation: extraction checklist ([../extraction-checklist.md](../extraction-checklist.md)) catches shape-without-substance.
- **Status discipline erodes under time pressure.** Obligations get promoted to `verified-against-primary` without the verbatim quote. Mitigation: random spot-check of one `verified-against-primary` obligation per cluster against the primary source. Zero drift expected; any drift triggers full cluster re-review.
- **Synthesis lags extraction.** Cluster analytical notes pile up without per-cluster synthesis. Mitigation: synthesis note is a per-cluster verification gate; the cluster is not "done" until the synthesis is written.
- **ADR backlog at end of Phase A.** All cross-cutting ADRs queue up to be written in one sitting; quality suffers. Mitigation: write within-cluster ADRs for self-contained obligations as they pass the gate; only cross-cutting ADRs wait.

## References

- [methodology.md](../methodology.md) — the operating methodology
- [README.md](../README.md) — research workspace orientation
- [extraction-checklist.md](../extraction-checklist.md) — per-source quality gate
- [/Users/adamsohn/.claude/plans/let-s-make-a-plan-quirky-crescent.md](/Users/adamsohn/.claude/plans/let-s-make-a-plan-quirky-crescent.md) — the execution plan this methodology governs
