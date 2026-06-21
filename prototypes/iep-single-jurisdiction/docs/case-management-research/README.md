# Case Management Research

Disciplined research workspace for designing the Texas SPED case-management system specified at [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md).

The goal of this folder is to make architecture decisions defensible: every design choice should reference a real obligation in a real source, not the author's intuition.

## Scope — not trivial

Multi-week effort. The surface includes federal statute and regulations (IDEA Part B, Section 504, ADA Title II, FERPA, ESSA), Texas statute (Tex. Ed. Code Ch. 29–30, 38) and admin code (19 TAC Ch. 89, 101, 102), TEA technical assistance, the Texas SPED Support TA network, ESC region materials, U.S. Supreme Court and 5th Circuit precedent, Texas SOAH hearing decisions, parent advocacy materials, competitive products, and practitioner voice. See [methodology.md](methodology.md) for the full scope, authority hierarchy, and quality bar.

## Status

| Layer | Status | Notes |
| --- | --- | --- |
| [methodology.md](methodology.md) | drafted | source-authority hierarchy, citation discipline, templates |
| [corpus-inventory.md](corpus-inventory.md) | seeded + 2 discovery passes | layers 1–15 enumerated; discovery log includes resources surfaced from TEA IEP Development TA (July 2020) and TEA Model IEP Form + Guidance (Nov 2022) |
| [obligations.md](obligations.md) | **70 tuples** | OBL-001 through OBL-070 across 5 source clusters + Phase B + Phase C. **~40 verified-against-primary** (post-2026-05-11 19 TAC §89 retrieval); OBL-017 challenged; AMB-005, AMB-010, AMB-012, AMB-013, AMB-014, AMB-015 resolved |
| [synthesis/definitions-glossary.md](synthesis/definitions-glossary.md) | populated A.1 + A.2 | core IEP vocabulary + federal definitions |
| [synthesis/ambiguity-resolution-log.md](synthesis/ambiguity-resolution-log.md) | 15 entries (10 resolved) | AMB-005, 010, 012, 013, 014, 015 resolved 2026-05-11 by 19 TAC §89 retrieval; AMB-009 partial; AMB-002, 008, 011 still open |
| [synthesis/contradictions-catalog.md](synthesis/contradictions-catalog.md) | **8 entries** | CON-001 to CON-008 — primary-text vs prior-paraphrase deltas, federal-vs-Texas anchor distinctions |
| [synthesis/a1-texas-iep-spine.md](synthesis/a1-texas-iep-spine.md) | done | Texas IEP spine + timeline mechanics + Texas-exceeds-federal diff |
| [synthesis/a2-federal-floor.md](synthesis/a2-federal-floor.md) | done | Federal floor + parent roles + records-access |
| [synthesis/obligation-interaction-map.md](synthesis/obligation-interaction-map.md) | done | 8 interaction families + 6 cross-cluster constraints + top-10 failure-mode ranking |
| TEA guidance | analyzed | [TEA IEP Development 2020](sources/tea-guidance/tea-iep-development-2020.md) — 1,355-line analytical note |
| TEA artifacts (forms) | analyzed | [TEA Model IEP Form (Nov 2022)](sources/tea-artifacts/tea-model-iep-form.md) — section-by-section walk |
| Texas statute (TEC Ch. 29 + §28.0211 + §30.002) | analyzed | [TEC Ch. 29](sources/texas-statute/tec-ch29.md); 9 promotions; OBL-017 challenged; OBL-036–039 added |
| Texas admin code (19 TAC §89) | **verified-against-primary (2026-05-11)** | [19 TAC §89 Subchapter AA](sources/texas-admin-code/19tac-ch89-subchapter-aa.md) — verbatim per-section extractions of the operative text from TEA-hosted [PDF](sources/texas-admin-code/19tac-ch89-subchapter-aa.pdf) (70 pages, April 2026 Update). Resolved access gap that had blocked verification of ~11 load-bearing obligations. |
| Federal regulations (IDEA Part 300 Subparts D+E) | analyzed | [34 CFR Part 300 Subparts D+E](sources/federal-regulations/34-cfr-part-300-subparts-d-e.md); 13 promotions; OBL-043–053 added |
| FERPA + ADA Title II | analyzed | [34 CFR Part 99 + 28 CFR Part 35](sources/federal-regulations/34-cfr-99-and-28-cfr-35.md); OBL-054–056 added |
| Discipline (federal + Texas) | analyzed | [Discipline cluster](sources/federal-regulations/discipline.md); OBL-057–062 added; state-machine sketch |
| Section 504 | analyzed | [34 CFR Part 104](sources/section-504/34-cfr-part-104-and-texas-guidance.md); OBL-063–067 added |
| Phase B (court precedent + TEA TA + SPP/APR) | consolidated survey + 3 per-case notes | [Phase B survey](sources/court-precedent/phase-b-survey.md); Endrew F. (OBL-068) + Show Me (OBL-069) + Indicator 13 (OBL-070); per-case notes for Rowley + Honig + Endrew F. at [scotus-fape-cases.md](sources/court-precedent/scotus-fape-cases.md) |
| Phase C (competitive + practitioner) | consolidated survey | [Phase C survey](sources/competitive/phase-c-survey.md); all observations inference-tagged |
| **Architecture decisions (ADRs)** | **8 ADRs adopted** | [decisions/](decisions/) — IEP content (0001), deadline calculator (0002), ARD lifecycle (0003), PWN+consent (0004), discipline state machine (0005), §504 (0006), legal-party roles (0007), audit + records access (0008) |
| [spec-to-architecture-map.md](spec-to-architecture-map.md) | done | 26 of 30 spec items (C1–C16, R1–R14) mapped to ADRs + obligations |

## Navigation

- [methodology.md](methodology.md) — how research is conducted here; obligation tuple schema; per-source template
- [corpus-inventory.md](corpus-inventory.md) — master source list, status-tracked, organized by authority layer
- [obligations.md](obligations.md) — extracted obligation tuples (the spine of architecture decisions)
- [sources/](sources/) — per-source analytical notes
- [synthesis/](synthesis/) — implications, contradictions, ambiguities (forthcoming)
- [decisions/](decisions/) — architecture decision records (forthcoming)

## How to add to this corpus

1. Pick a source from [corpus-inventory.md](corpus-inventory.md) (or add one).
2. Fetch it locally if possible; record local-copy path and access date in the analytical note metadata.
3. Use the per-source template in [methodology.md](methodology.md).
4. Update [corpus-inventory.md](corpus-inventory.md) status field.
5. Add obligation tuples to [obligations.md](obligations.md) with full citations.
6. Add discovered downstream resources to [corpus-inventory.md](corpus-inventory.md) under the right authority layer.

## How to use the corpus in design

Architecture decisions belong in `decisions/` ADRs. Each ADR:

- States the question
- References the obligation IDs that constrain the answer
- References the practitioner / competitive evidence that supports the answer
- States the decision and the alternatives considered
- Acknowledges what the decision does not cover

If an ADR cannot reference real obligations, it's premature — go research first.

## Things to remember

- A confident wrong answer about a child's IEP can shape a real child's plan. Cite or don't claim.
- TEA guidance describes what TEA monitors; it is not the law. Where guidance differs from regulation, both get logged and the architecture handles both.
- Texas-specific terminology matters. "ARD committee" is the IEP team in Texas; "FIE" is the initial evaluation; "REED" is the review of existing evaluation data. The product surfaces use Texas terms; the research uses both so future cross-state work isn't blocked.
- Person-first language. Where a source uses outdated framing, note it but do not repeat it in synthesis.
