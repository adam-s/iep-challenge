# IEP platform

Special-education case-management infrastructure for children with disabilities. The active line of work is **federal → state → district** jurisdictional layering: a single registry of obligations with tightening-only overrides per state and per district, resolved by one pure function so every guard, validator, and UI gate sees the same answer.

## Layout

- **Active build** — to be filled in as `apps/` and `packages/` are reintroduced at the repo root with jurisdictional resolution wired through them.
- **`prototypes/iep-single-jurisdiction/`** — the prior monorepo (full `apps/` + `packages/` + `docs/` + `infra/`) preserved as a reference snapshot. Single-jurisdiction (federal floor only); the corpus, OBL register, state-machine guards, and UI primitives there are mineable for the rebuild.
- **`prototypes/iep-app-shells/`** — visual reference garden. The aesthetic standard the new surfaces lift from.
- **Other `prototypes/iep-*`** — earlier domain explorations (ARD lifecycle, assessment, capture-mobile, case-management, messaging, resource-chat, rights-graph).

## Project rules

[`CLAUDE.md`](CLAUDE.md) holds the operational rules — ethics, language, lift loop, journey loop, the three-point legal-floor invariant. Read it before touching code.
