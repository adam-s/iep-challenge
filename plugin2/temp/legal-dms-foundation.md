# Legal-DMS as foundation — the Document primitive, not a feature

**Status:** design — direction agreed (legal-DMS is the substrate). The "minimum-for-PWN vs full primitive" decision is resolved: the substrate shipped. See the Reality-check below.
**Date:** 2026-05-25 · **Reality-checked:** 2026-05-28
**Pairs with:** [document-centric-design.md](./document-centric-design.md) (the 5-primitives architectural design) · [document-inventory.md](./document-inventory.md) (the 24 document types) · [../../docs/legal-dms-primitives.md](../../docs/legal-dms-primitives.md) (the 26-primitive iManage/NetDocs functional inventory) · [foundation-hardening.md](./foundation-hardening.md) (current direction)

---

> **⚠ Reality-check (2026-05-28).** This doc's "Honest state" section below was written when the Document primitive was mock-only. **It is now stale — the substrate shipped (~2026-05-25).** The live DB (`apps/host/.data/plugin_host.sqlite`) holds real rows: `doc_documents`=49, `doc_versions`=32, `doc_audit`=45, `doc_signatures`=3, `doc_matters`=6, plus `doc_disclosures`. 13 of ~20 plugins have real `tables.ts` persistence; only `matter-workspace` still references `mockData`. The status tables below are corrected inline. The *reframe* (legal-DMS is the foundation, not a feature) holds and is the reason the substrate now exists.

---

## The reframe

I (the coding agent) had been treating "legal-DMS substrate" as one option among many for what to build next — Sam-first vs Casey-first vs cleanup-first vs rights-graph-first. That framing is wrong.

**Legal-DMS is the foundation everything else sits on, including the Waypoint differentiator.**

A teacher modifying a lesson for a student needs:
- The student's IEP — a Document, versioned (the modified lesson cites IEP-at-version-N)
- The lesson — a Document
- The modified lesson — a Document with parents=[lesson@vX, IEP@vY]
- Citations linking modifications back to specific IEP fields — the document graph + provenance
- Version awareness — when the IEP changes, the modified lesson goes stale (parent-pinned-to-version)
- Teacher attestation — signature record
- Audit trail (AI generated this line; teacher edited that line) — provenance
- Retention — modified lessons are FERPA records
- Parent access — FERPA right to inspect, redacted per persona

Every one of those is a legal-DMS primitive. Without the substrate, we'd ship the differentiator on top of fake documents, and any feature claim about provenance / version safety / FERPA compliance would be a fiction.

The Waypoint job is **load-bearing for the product**. The legal-DMS substrate is **load-bearing for the Waypoint job**. The DMS isn't a feature competing for tranche slots — it's the foundation everything is built on.

---

## Honest state of the Document primitive — ✅ resolved 2026-05-28

> The table below is the **original 2026-05-25 snapshot, kept for the record.** Every "don't have" in it has since been built. Today: `@plugin/document` owns real Drizzle tables (`documents`/`versions`/`signatures`/`audit`/`disclosures`), applied on boot; `DocumentApi` reads/writes them; the live DB persists 49 documents, 32 versions, 45 audit rows, 3 signatures across server restarts. The "every document is fiction" claim that followed is **no longer true.**

*(Original 2026-05-25 snapshot:)*

| Layer | What we have | What we don't |
|---|---|---|
| Framework registries | `StateMachineRegistry`, `ServerActionRegistry`, `AccessControlRegistry` (unused), `ExtensionRegistry`, `AuditWriter` (writes to memory) | None of them holds documents |
| Document type | `mockData.DocumentSummary` TypeScript interface | No storage; no schema enforcement; no versioning; no signing; no retention; no graph |
| Storage | better-sqlite3 + Drizzle wired in `boot.ts`; an empty `.data/plugin_host.sqlite` file | Zero tables. Zero migrations. Zero data. |
| Audit | InMemoryAuditWriter in boot | Nothing emits audit records for documents |
| Activity feed | Derived from mockData via `deriveActivityForMatter` | Not from real audit |

*(End original snapshot. As of 2026-05-28 every cell in the "What we don't" column has been delivered, except retention/graph — see the primitive table below.)*

## The 26 primitives from `legal-dms-primitives.md` — status check

| # | Primitive | Status |
|---|---|---|
| 1 | Matter-centric workspace | ✅ Real `doc_matters` store (`packages/matter`), 6 rows; MatterApi live. (Folder templates still ❌) |
| 2 | Workspace templates / folder packs | ❌ |
| 3 | Document profiling (mandatory metadata) | ✅ `profile` JSON column on `documents`; typed per document type |
| 4 | Document types (type-driven metadata templates) | ✅ `DocumentTypeDefinition` extension point + per-type plugins (pwn, iep, …) |
| 5 | Version control | ✅ `documentVersions` table + `addVersion` API; 32 real version rows |
| 6 | Check-in / check-out | ❌ (intentionally — the legal model favors this over live co-editing; see foundation-hardening.md §3) |
| 7 | Email filing into matter | ⚠ Document type `message` exists (`messages` plugin, real tables); no email-ingest flow |
| 8 | "Send link, not attachment" share flow | ❌ |
| 9 | Full-text + OCR search across corpus | ❌ |
| 10 | Saved searches / favorites / my matters | ❌ |
| 11 | Related matters / related documents pivot | ❌ |
| 12 | Ethical walls / conflict screens | ✅ accessControl evaluator now wired + enforced (rights-graph edges, per-policy gates); `doc_disclosures` records FERPA disclosure |
| 13 | Audit trail / activity log | ✅ `documentAudit` table, 45 real rows; written on every state change. (Realtime push of the feed: seam exists, dormant — see #23) |
| 14 | Records management (retention, disposition holds, lit hold) | ❌ Retention rule named in inventory; no engine |
| 15 | Document comparison / redlining | ❌ |
| 16 | Templates and document assembly | ⚠ Templates plugin scaffolding exists; no instantiation |
| 17 | Mobile and offline access | ❌ |
| 18 | Co-authoring / Microsoft 365 integration | ❌ (probably never in scope) |
| 19 | AI-assisted classification | ❌ |
| 20 | Permission inheritance (workspace → folder → document) | ❌ |
| 21 | Filing wizard / quick-file affordances | ❌ |
| 22 | Bulk import / migration tooling | ❌ |
| 23 | Notifications / matter-followers / watch-this-matter | ⚠ Realtime seam built (`RealtimeBus`, topic contributions) but dormant — no plugin publishes yet. First slice (live inbox) planned in foundation-hardening.md §3 |
| 24 | Predictive filing | ❌ |
| 25 | Word add-in / Office integration panel | ❌ (probably never in scope) |
| 26 | Stable document URLs (with version pinning) | ⚠ Doc IDs stable + `getDocument(id, atVersion?)` exists; URL-level version pinning not surfaced |

Tally (2026-05-25): 0 implemented · ~6 partially scaffolded · 20 not started.
**Tally (2026-05-28): ~7 implemented** (matter, profiling, doc types, versioning, ethical-walls/disclosure, audit, + signatures) · ~3 partial (email filing, notifications, stable-URL pinning) · ~16 not started.

The Document primitive **now exists and persists.** The remaining ❌ rows are real-DMS breadth (search, redlining, retention engine, bulk import, Office integration), not foundation gaps.

---

## Three-tier layering

This is the architecture that makes legal-DMS the foundation. Each tier has a single clear responsibility.

### Tier 1 — Framework (`@plugin/document`, new package)

Owns the **universal Document contract**. Every document in the system is this shape regardless of type. Framework code never branches on `document.type`.

Concretely:
- Drizzle tables for documents, versions, signatures, audit, graph
- Migrations to create them on first boot
- The Document API: `createDocument`, `getDocument(id, atVersion?)`, `addVersion(id, snapshot, by)`, `signDocument(id, partyId, role)`, `voidDocument(id, by)`, `getAudit(docId)`, `getGraph(docId)`, `listDocuments(matterId, filter?)`, etc.
- The `DocumentTypeDefinition` extension point (the contract type plugins implement)
- The retention engine (cron-ish job that runs disposition rules)
- The permission evaluator (uses the rights graph from `@plugin/runtime/src/accessControl`)
- The (eventual) search index

Provides storage + version + audit + signature + graph + retention + ACL — none of which a type plugin should reimplement.

### Tier 2 — Per-type plugins (`plugins/pwn`, `plugins/iep`, `plugins/lesson`, …)

Each type plugin contributes a **DocumentTypeDefinition** to the framework. The plugin describes its type; the framework handles the substrate.

Shape (informal):

```
DocumentTypeDefinition {
  id: "pwn"                              // matches Document.type
  displayName: "Prior Written Notice"
  glyph: "📄"                            // for DocumentRow
  profileSchema: ZodSchema                // validates Document.profile
  stateMachine: AnyStateMachine          // xstate
  signingRules: {
    required: (doc) => PartyId[],
    optional: (doc) => PartyId[],
  }
  retentionRule: {
    rule: "permanent" | { years: number, after: "services_end" | "creation" },
  }
  source: "district" | "state" | "publisher" | "ai_generated" | ...
  renderer: ComponentType<{ document }>   // read view
  composer?: ComponentType<{ matterId, onSave }>  // create/edit view
  predicates?: AccessControlPredicate[]    // rights-graph contributions
  transitions?: TransitionDefinition[]    // optional UI for state transitions
}
```

The PWN plugin: contributes one DocumentTypeDefinition for "pwn". That's it. Doesn't reach for storage, doesn't manage versions, doesn't write audit records — framework does all that, called by the type's transition logic.

When the type's machine sends `SEND`, the framework's `signDocument`/`addVersion`/audit-writer/notification chain runs. The plugin says *what* a PWN is; the framework says *how* documents work.

### Tier 3 — Surface plugins (`plugins/matter-workspace`, `plugins/directory`, future `plugins/cm-home`, `plugins/parent-home`, …)

Render documents but don't define them.

- `matter-workspace`'s ProfilePane calls `getDocument(id)` from the framework, gets a Document of unknown-to-it type, dispatches to the registered renderer for `document.type`. ProfilePane chrome is one component; the body of every document type is the type plugin's renderer.
- Same for DocumentRow: framework provides Document with `type` + `state` + `title`; DocumentRow consults the type registry for glyph/label; renders.
- Future `plugin-cm-home` (Casey's persona inbox): calls `listDocuments({ assignee: persona.id, state: { in: ["draft", "in_review", "sent"] } })` from the framework; renders results as DocumentRows.

Surface plugins are agnostic to document types. They consume the universal Document shape and dispatch type-specific renderers.

---

## Why this layering — the failure mode it prevents

The plugin/ failure was: every module (`plugin-meetings`, `plugin-feed`, `plugin-messages`, the bespoke `PwnSection`) reinvented storage + state machine + audit + signatures + version logic. When the OBL-006 three-point enforcement bug appeared in one module, the same bug class was reachable in three other modules; each had to be fixed separately. Each module was 80% framework-plumbing, 20% domain-specific.

The legal-DMS reframe says: framework owns the plumbing once. Type plugins are 100% domain-specific. New document types ship faster (recipe is fixed). Bugs in plumbing get fixed in one place.

CLAUDE.md anti-pattern #1 codifies this: *"No N-modules-each-reinventing-the-plumbing."* Tranche 9 was originally framed as "extract PWN as a real plugin" — but extracting PWN without first building the substrate would mean PWN plugin reinvents storage/audit/etc. The same failure mode at a smaller scale.

The legal-DMS-as-foundation reframe shifts Tranche 9: **build the substrate first; THEN extract PWN onto it.**

---

## What "minimum Document primitive for PWN" includes

Two extremes:

### A — Minimum that PWN needs (recommended)

Ship just enough that PWN can be a real document-type plugin. Defer everything else until the second or third type plugin forces it.

Includes:
- Documents table + CRUD
- Versions table + addVersion + getDocument(id, atVersion)
- Signatures table + signDocument + isFullySigned
- Audit table + auditWriter writes here (replaces InMemoryAuditWriter for documents)
- Document state field + transition via type's state machine
- DocumentTypeDefinition extension point
- Type-registered renderer dispatched by ProfilePane

Defers:
- Document graph (parents/children) — added when first cross-doc citation lands (probably IEP→PWN)
- Retention engine — added when first disposition policy is real
- Full-text search — added when search becomes user-visible (likely Casey's inbox)
- Permission inheritance — added with rights graph (deferred to Phase 5)
- Templates / document assembly — added when first composer needs it
- Predictive filing — far future
- Word/Office integration — probably never in scope

This is the **minimum that makes PWN a real document**, not a mocked one. Everything else accretes when forced.

### B — Full primitive up-front

Build every framework-tier primitive before the first type plugin lands. Storage + versions + audit + signatures + graph + retention + search + ACLs + templates.

- **Pro:** any future type plugin works immediately; no "primitive missing" blockers
- **Con:** lots of code written without a real consumer; abstractions likely wrong on first try; weeks of work before first user-visible win

**Recommendation: A.** The pattern from plugin/ + this rebuild: build what's needed, lift what's reused, defer what isn't forced. The minimum for PWN is enough to validate the substrate; the rest gets added when the second-or-third type plugin demands it.

---

## Revised tranche order

> **✅ Tranches 9–11 shipped (as of 2026-05-28).** The substrate, PWN, and IEP are all real plugins on real storage. The recipe below is kept as the record of how it was built; "Done when" criteria are met. Current work has moved to **hardening** (selectors, realtime activation, convention normalization) — see [foundation-hardening.md](./foundation-hardening.md).

The previously-planned Tranche 9 (extract PWN as plugin) gets reordered. **Substrate first, then PWN onto it.**

### Tranche 9 (revised) — `@plugin/document` substrate ✅

**Done when:** matter-workspace's documents are stored in SQLite, versioned, audited via the real auditWriter, and dispatched through the framework's Document API. *(Met — `doc_documents`/`doc_versions`/`doc_audit` persist real rows.)*

Concretely:
1. Create `@plugin/document` package
2. Drizzle schema: `documents`, `versions`, `signatures`, `audit_records`
3. Migration to create on first boot
4. Document API surface (createDocument, getDocument, addVersion, signDocument, getAudit, listDocuments)
5. DocumentTypeDefinition extension point + a default type ("generic") so existing mockData can be ported
6. Replace mockData's documents-by-Map with real Drizzle reads — seed from existing mock fixtures on first boot
7. ActivityFeed switches from `deriveActivityForMatter` to `instance.audit.drainForMatter(matterId)` — real audit, not derived
8. Snapshot regression: existing surfaces still render

Visual change: minimal. Architectural change: enormous. After Tranche 9, "documents" are real.

### Tranche 10 — First real type plugin: PWN

**Done when:** A user can compose a PWN (the seven §300.503 fields), send it (xstate transition + audit + signature requirement creation), the recipient can acknowledge it (signature record), the document appears in version history.

- `plugins/pwn` package
- DocumentTypeDefinition for PWN: profileSchema (7 fields), stateMachine (the one we have, moved here), signingRules, retentionRule, renderer, composer
- matter-workspace's PwnTransitions becomes a no-op (the type plugin owns transitions); ProfilePane dispatches to PWN's renderer
- "Create PWN" affordance somewhere (matter shell's Files tab toolbar?)

### Tranche 11 — Second type plugin: IEP

**Done when:** The IEP isn't a mocked row anymore — it's a real document with the major sections (PLAAFP, goals, accommodations, services, placement) rendered.

Same recipe as PWN, applied to IEP. The recipe is faster this time because the pattern is established.

### Tranche 12+ — As the document inventory dictates

- Consent (binary state, signature flow) → unlocks Pat reading + signing the real IEP
- Evaluation Report + Eligibility Determination + REED → unlocks Priya's eval pipeline
- Lesson (the curriculum doc) → first Class-C plugin
- Modified Lesson (the Waypoint differentiator) → derives from Lesson + IEP
- Meeting Notice, Meeting Notes, Message, Phone Log → communications class
- Progress Report, MDR, FBA/BIP, Transition Plan → the IEP-adjacent compliance plugins

Each ships on the substrate. None reinvents plumbing.

### Phase 5+ — Rights graph + the redacted fields, retention engine, search

Land when the first surface demands them. Rights graph: first per-persona-redacted field (phone, email). Retention engine: first real disposition. Search: Casey's inbox at scale.

---

## Open questions

These shape the substrate. Worth deciding before Tranche 9 starts.

1. **Storage: SQLite via Drizzle, or something else?** plugin/ used SQLite + Drizzle and it worked end-to-end. For dev: in-process, simple, no separate service. For prod: SQLite scales further than people expect, but Postgres-via-Drizzle (with the same schema) is a one-line swap. Carrying forward SQLite is the lighter call.
2. **Package structure: `@plugin/document` as its own package, or part of `@plugin/runtime`?** Separate is cleaner (Document is a load-bearing primitive, not framework plumbing). Runtime is fewer packages. I lean separate.
3. **DocumentTypeDefinition shape — what's required vs optional?** Probably profileSchema + renderer are required; composer + transitions + predicates are optional. But composer not being required means we can have read-only types (Procedural Safeguards is state-issued; districts don't compose them). Worth nailing down before the first type plugin.
4. **Does the substrate define a "generic" default DocumentTypeDefinition** so the migration from mockData has something to slot existing documents into, or does every document require a registered type plugin from day one? Generic-fallback is pragmatic; type-required is principled.
5. **AuditWriter: replace InMemoryAuditWriter wholesale, or layer the document audit on top of it?** Cleanest: document audit becomes a topic on the existing auditWriter; the existing pipeline keeps working for non-document events. Other events (persona switching, server actions on non-documents) keep going through the existing in-memory writer.
6. **Matter primitive — does the substrate define this too, or stay as plugin-local data?** Matter is one of the 5 primitives per `document-centric-design.md`. A real Matter table (and a Matter API) probably co-lands with Document. matter-workspace's mockData matter becomes a real Drizzle row.

---

## What's not in this doc

- The full Document primitive implementation (this is design, not code)
- The DocumentTypeDefinition TypeScript types in detail (sketched but not nailed)
- The Drizzle schema (Tranche 9's first commit)
- Pattern docs for documents (one Pattern per type — PWN Pattern, IEP Pattern, etc. — to be written as types ship)
- Persona-shaped surfaces (Casey's inbox, Pat's read+sign queue) — those come after document types exist

This doc captures the architectural decision: **legal-DMS is the foundation. Build the Document primitive before any type plugin. Recipe replicates.** Implementation tranches follow.
