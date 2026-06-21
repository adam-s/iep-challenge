# Design — IEP case-management

Six entry points, six questions. Read them in this order on first contact:

1. **[paradigm.md](paradigm.md)** — *What kind of product are we actually building?* The hybrid paradigm (long-term care stewardship meets GitHub change-management), how the rights graph + state machines + compliance regime weave through every surface, the surface inventory mapping each route to its anchor, the analog reference table + visual pattern library. Read this first — every other doc assumes the paradigm is settled.

2. **[analogs/](analogs/)** — *For each external product we draw from, what exactly do we steal?* Depth behind paradigm.md's reference tables. Per-product: workflows, named UI patterns, design decisions, anti-patterns, and where each lands in our app. Read this when designing a new surface and you know its primary anchor.

3. **[principles.md](principles.md)** — *Why does the app look this way?* The fifteen design principles, the seven failures we're eliminating, the canonical color / type / spacing / motion tokens. Load-bearing reference for every surface decision.

4. **[primitives.md](primitives.md)** — *What do I compose surfaces from?* The canonical primitive grammar: semantic slots, row families (`ActionRow`, `TrackBoardRow`, `EntityLookupRow`), workflow/evidence/document primitives, route-group scaffolding, and the single rules for status rendering / deadline rendering / click contracts.

5. **[navigation.md](navigation.md)** — *Where does each persona go, and what completes in one click?* Interaction rules, the "whose minutes are we spending" frame, the route map, the one-click verbs that work today, the dead ends we closed, and the open backlog ordered by user-minute cost.

6. **[scenarios.md](scenarios.md)** — *Which seeded student exercises which failure mode?* Catalog of the named scenario students in [Cedar Falls ISD](../../prototypes/iep-case-management/src/db/seed/), indexed by failure mode and by demo route. Pair with [`seed-snapshot.json`](../../prototypes/iep-case-management/src/db/seed-snapshot.json) for live IDs.

## When to update which

| You... | Update |
|---|---|
| Make a paradigm-level decision (new analog wins, new woven system, new surface type) | `paradigm.md` |
| Add depth on an analog product (workflows, patterns, anti-patterns) | `analogs/{software, healthcare-throughput, healthcare-stewardship}.md` |
| Change a token (color, type size, spacing scale) | `principles.md` |
| Introduce a new visual primitive — or retire an existing one | `primitives.md` |
| Add / change / close a route, or shift the priority backlog | `navigation.md` (and the surface inventory in `paradigm.md`) |
| Add a named seed scenario or change the schema of `NAMED_STUDENTS` | `scenarios.md` |
| Re-shape the persona's daily journey or jobs-to-be-done | [`personas/*.md`](personas/) |

Plus [`docs/case-management-research/`](../case-management-research/) for the obligation map and ADRs that ground all of the above in 34 CFR Part 300, TEC §29.004, and 19 TAC §89.

## Conventions

- Markdown links are repo-relative so they navigate in VS Code, GitHub, and a checked-out clone.
- Component / file references use the same `[label](path)` format (clickable in VSCode extension contexts).
- Every doc has a "what is normative vs descriptive" line; descriptive sections age, normative sections need updates when reality drifts.
