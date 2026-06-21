# Files (PDF / image / audio / scan) as managed Documents

**Status:** design — direction agreed (files are Documents; bytes in object storage at a URI in profile; one substrate handles audit / versions / disclosure / retention / graph for files the same as for IEPs).
**Date:** 2026-05-26 · **Reality-checked:** 2026-05-28
**Pairs with:** [document-centric-design.md](./document-centric-design.md) (5 primitives), [document-inventory.md](./document-inventory.md), [messaging-design.md](./messaging-design.md) (attachments reference this design's File type), [foundation-hardening.md](./foundation-hardening.md) (current direction).

> **Reality-check (2026-05-28).** The "No code yet" note is stale — the Document substrate this design rides on is **built and persisting** (`@plugin/document`: `documents`/`versions`/`signatures`/`audit`/`disclosures` tables, real rows in the live DB). This design's core claim (a file IS a Document; no new substrate needed) is therefore now *verified by the running code*, not merely asserted. What remains unbuilt is file-specific: the object-storage byte sink (S3-style URI) and the upload/scan ingest flow. The M1/M2/M3 tranche-sequencing note further down is from the messaging build and has been overtaken.

---

## 1. The reframe in one sentence

A file (PDF, image, audio recording, scanned signed consent, video of an IEP meeting) IS a Document. The bytes live in object storage at a URI; the Document holds the metadata. No new substrate is needed — the existing `Document` shape supports it without schema changes.

This collapses what would otherwise be a parallel "files / attachments / blob storage" subsystem into the existing Document substrate. Same audit log. Same version table. Same disclosure rows. Same retention. Same graph edges.

## 2. Why "files are just Documents" is the right call

The alternative — files as a separate `attachments` table with their own audit and access control — fires every anti-pattern from `plugin2/CLAUDE.md`:

- **Anti-pattern #1 (N-modules-each-reinventing-the-plumbing).** A parallel file table needs its own audit log, its own disclosure recording (FERPA still applies to file access), its own version history (signed PDF v1 unsigned, v2 signed, v3 countersigned), its own retention rule. Substrate already does all of this.
- **Anti-pattern #4 (persona-as-filter vs persona-as-reader).** File access control would re-invent the rights-graph reads (case_managerships, family_memberships, teacher_assignments).
- **Anti-pattern #8 (deletable-claims-of-enforcement).** "Files respect FERPA disclosure" needs the three-point invariant (domain guard, server-action validator, UI gate). Easier to enforce once on Documents than twice (once on documents, once on files).

The single-substrate model means:

| Concern                | How it works for files                                                          |
|------------------------|---------------------------------------------------------------------------------|
| Audit                  | `doc_audit` row written on read / write / share. Same query as any Document.    |
| Versions               | New bytes → new sha256 → new `doc_versions` row with new `storageUri` in snapshot. Immutable storage. |
| Signatures             | A scanned signed PDF carries `doc_signatures` rows. Parents sign on the same machinery as any other Document. |
| Disclosure (FERPA §99.32) | Opening the file (via signed URL) writes a `doc_disclosures` row before bytes are served. |
| Retention              | State-floor retention rule on the file Document. When retention expires, the row is purged AND the bytes at `storageUri` are deleted. |
| Graph                  | A message attaches a file via `profile.attachedDocumentIds`. A PWN announces a finalized consent PDF the same way. |
| Search                 | Free — file Documents are in the same `documents` table as everything else. |

## 3. The Document interface — confirmed shared

Files use the same `Document` shape as every other type. No schema change to `doc_documents`.

```ts
{
  id: "file:...",
  matterId: "matter:...",
  type: "file",                       // OR fine-grained (see §4)
  title: "Pat's signed consent form (Dec 9 2025)",
  profile: {
    mimeType: "application/pdf",
    sizeBytes: 482931,
    originalFilename: "consent_signed.pdf",
    storageUri: "s3://plugin2-files/file:abc.../sha256:def...",
    sha256: "def...",
    // type-specific (if needed)
    pageCount?: 4,
    width?: 1920,
    height?: 1080,
    durationSec?: 1830,
  },
  state: "draft" | "finalized" | "voided",
  source: "parent" | "district" | "school" | "ai_generated",
  authorPartyId: "party:..."          // who uploaded (or system)
  ...
}
```

The substrate doesn't change. The `profile` JSON holds the file-specific metadata; the `Document.type` discriminator tells renderers which shape to expect.

## 4. One `file` type vs many — open decision, slight lean toward fine-grained

The Document inventory's Class A (legal) vs Class C (curriculum) split makes the legal classification of a file matter. A signed consent PDF is `A_legal`; a parent's photo of a homework page is `C_curriculum`; a phone recording is `B_communication`.

Two viable shapes:

**Option A — single `file` type, `profile.legalClassification` discriminates.** Simpler. One type plugin. One renderer dispatching on `mimeType`. Classification stays in profile.

**Option B — multiple file types per classification: `file_legal`, `file_curriculum`, `file_communication`, `file_evidence`.** More aligned with how the inventory thinks about retention + audit posture. Renderers can be type-specific (a signed-consent-PDF renderer shows signature pads; a video-of-meeting renderer shows a player + transcript).

Recommendation: start with **Option A** (single `file` type), promote subtypes only when a type plugin's renderer genuinely needs different chrome. Same logic as the edge-types decision in messaging — don't carve the abstraction before there's a second callsite.

The `DocumentTypeDefinition` for `file` carries `classification` already, but the substrate currently allows only one per type. Either: (a) widen `DocumentTypeDefinition` to allow `classification: DocumentClassification[]` for the file type, or (b) keep one classification at the type level and let `profile.legalClassification` override per-row for retention/audit. Lean (b) — less framework surface change.

## 5. Storage abstraction — `@plugin/storage`

A small new package abstracts the bytes interface. One ApiRef, two implementations (filesystem dev, S3 prod), behind one interface. Same pattern as the existing `dbClientApiRef` abstraction.

```ts
export interface StorageApi {
  put(
    documentId: string,
    bytes: Buffer | ReadableStream,
    contentType: string,
  ): Promise<{ uri: string; sha256: string }>;

  get(uri: string): Promise<ReadableStream>;

  // Time-limited URL the client can fetch directly. Bytes are NOT
  // publicly accessible without this — the URL is the only way out.
  signedUrl(
    uri: string,
    opts: { expiresInSeconds: number; downloadFilename?: string },
  ): Promise<string>;

  delete(uri: string): Promise<void>;
}
```

URI scheme:

- **dev:** `file:///<repo>/plugin2/storage/<documentId>/<sha256>` — gitignored directory, mkdir on first write.
- **prod:** `s3://plugin2-files/<documentId>/<sha256>` — versioned bucket, lifecycle rules for retention.

Bytes are content-addressed by sha256 INSIDE the documentId's directory. This means:

- Two uploads with identical bytes produce one storage object (deduplication possible if needed).
- Versions of the same file Document write to new sha256 paths but stay under the same documentId prefix. Easy to list / delete / archive at the document level.
- Tampering is detectable — the sha256 in `profile.sha256` is the authoritative content hash.

## 6. Upload flow — server-action gated, sha256 verified

The composer / file-picker affordance:

```
1. Client posts bytes + originalFilename + mimeType to upload server action.
2. Server validates:
   - rights check (does the actor have write access to this matter?)
   - mimeType allowlist (defer in dev; enforce in prod)
   - size limit (configurable per matter; default 50MB)
3. Server streams bytes to storage.put(...), receives storageUri + sha256.
4. Server creates the file Document row via documentApiRef.create(...).
5. Server writes the doc_audit row ("file:abc... uploaded by party:casey, sha256=def...").
6. Server returns the new documentId to the client.
7. Client uses documentId in profile.attachedDocumentIds of whatever Document it's attaching to.
```

The client never gets the storageUri. It only ever gets documentIds. To read bytes, the client requests `/api/files/:documentId/signed-url`; the server checks rights graph, writes a disclosure row, returns a time-limited signed URL.

## 7. Render — one `FileRenderer` dispatching on mimeType

The type plugin contributes a single `DocumentRendererDefinition` whose `renderBody` dispatches:

| `profile.mimeType` prefix | Render                                                    |
|---------------------------|-----------------------------------------------------------|
| `application/pdf`         | `<iframe src={signedUrl}>` OR `react-pdf` for inline page navigation |
| `image/*`                 | `<img src={signedUrl}>` with download chip                |
| `audio/*`                 | `<audio controls src={signedUrl}>` + transcript chip if available |
| `video/*`                 | `<video controls src={signedUrl}>` + transcript chip if available |
| `text/*`                  | Fetch + render inline (markdown for `text/markdown`)      |
| everything else           | Download chip ("Download <filename> · <size>")            |

Signed URLs are requested at render time. The renderer is server-side (RSC), so the rights check + disclosure recording happens before any byte URL is emitted to the client.

## 8. Disclosure recording — at the signed-URL step

Per FERPA §99.32, the moment a file's bytes are made available to a reader is the moment the disclosure must be recorded. That's the signed-URL request, not the Document-row read.

Flow:

```
1. Client requests /api/files/:documentId/signed-url
2. Server resolves accessor (current persona)
3. Server checks rights graph: can this persona read this Document?
   - case_managerships / family_memberships / teacher_assignments edges
   - written_consent edges if applicable
4. Server writes doc_disclosures row:
   { documentId, matterId, studentId, accessorPartyId,
     accessorRole, basis: derived-from-relationship, meta }
5. Server calls storage.signedUrl(...) with short TTL (e.g. 60s)
6. Server returns URL to client; client fetches bytes directly from storage
7. The bytes-fetch itself is NOT logged again — the disclosure is the legal record.
```

Disclosure basis vocabulary is already defined in [schema.ts](../packages/document/src/schema.ts) (`legitimate_educational_interest`, `parent_self_inspection`, `student_self_inspection`, `written_consent`, `audit`, `court_order`, `transfer_lea`, `medicaid_billing`, `research`, `correction`). The signed-URL endpoint derives basis from the persona-kind + relationship type.

## 9. Versioning — immutable bytes, mutable Document

The substrate's `doc_versions` table already handles this. A new "version" of a file Document means:

1. New bytes uploaded → storage.put returns new sha256 + new storageUri.
2. New `doc_versions` row with `snapshot = { mimeType, sizeBytes, storageUri, sha256, ... }` — i.e. the new profile.
3. The Document row's `profile.storageUri` and `profile.sha256` update to the new values.
4. Old bytes stay in storage at the old sha256 path. The old `doc_versions` row's snapshot still references them.
5. Reading v1 of the Document = reading the v1 `doc_versions` snapshot, signed-URL-ing against the v1 storageUri. Bytes are reproducible forever (until retention purge).

This is how the substrate already works for every Document type. Files don't need anything special.

## 10. Retention — substrate handles the byte deletion at purge time

When a Document's retention rule expires (state-floor: 5–7 years for most states; longer for some IDEA records), the substrate's retention job:

1. Selects file Documents whose retention has expired.
2. For each, lists `doc_versions` rows + the current `profile.storageUri`.
3. Calls `storage.delete(...)` on each historical and current URI.
4. Purges or anonymizes the Document row per the retention policy.
5. Writes a `doc_audit` row with `eventId: "retention.purge"`.

This is the same retention machinery that runs for any other Document type. Files don't need bespoke deletion logic.

## 11. Edge concerns — deferred

| Concern                       | Defer? | Trigger to revisit                              |
|-------------------------------|--------|-------------------------------------------------|
| Antivirus / MIME sniff on upload | Yes (stub in dev) | First production deploy |
| Chunked / multipart upload for large files (>50MB) | Yes | First request for video-of-meeting or audio-of-IEP-meeting recording (likely Sam's classroom video evidence) |
| Inline images in message prose | Yes | M3 of messaging tranche; renderer resolves doc-id → signed-URL per image at render time |
| OCR / text extraction (PDF → searchable text) | Yes | When matter-shell search needs to hit PDF body content. Probably a separate `plugin-ocr` that contributes a derived `text` Document linked via `derived_from` edge. |
| Image thumbnails | Yes | When the matter Files tab gets crowded — generate at upload, store as a second sha256 path |
| Browser-side encryption | Yes | When the SaaS / multi-LEA model needs zero-trust storage. v1 trusts the storage provider. |
| Watermarking (e.g. "Pat Rivera viewed 2026-03-12") on PDF rendering | Yes | When legal team requests forensic-watermark per access. Renderer composes the watermark at signed-URL time. |

## 12. Sequencing — one tranche, separate from messaging

**F1 — File Documents end-to-end.** Single tranche scope:

1. `@plugin/storage` package + filesystem + S3 implementations + ApiRef.
2. `plugin-files` plugin: `file` `DocumentTypeDefinition`, `FileRenderer` dispatching on mimeType, the `<UploadField>` client component, the `uploadFileAction` server action.
3. `/api/files/:documentId/signed-url` endpoint + rights check + disclosure write.
4. Matter shell Files tab includes file Documents (just another type in the polymorphic table).
5. One verdict-gate-shaped E2E: Casey uploads Pat's signed-consent PDF; it appears in the matter Files tab; clicking opens the inline PDF viewer; Pat (as family persona) can see it; Avery (admin persona) can see it; the disclosure rows show up in the audit panel.

**Sequencing call: ship F1 AFTER messaging M1 + M2, BEFORE M3.**

Reason: M2 (document attachments referencing existing matter Documents) demonstrates the attachment-chip UX without needing file upload. M3 (drafts + autosave + reply modes) is independent. F1 slots in cleanly between them — once F1 lands, the message composer's `Attach document` picker gains an `Upload new file` affordance that creates a file Document and references it via the same `profile.attachedDocumentIds`. No re-architecture of either tranche.

## 13. What this design does NOT add to the substrate

Explicitly:

- **No new tables in `doc_documents` / `doc_versions` / `doc_audit` / `doc_disclosures`.** All file-specific data lives in `profile` JSON.
- **No new extension points.** `DocumentTypeDefinition` + `DocumentRendererDefinition` cover the file type.
- **No new state machine.** File state (`draft` → `finalized` → `voided`) is the same vocabulary as other Documents; the type plugin's allowed-transitions is the only new declaration.
- **No file-specific access control.** Rights graph + disclosure recording, identical to any other Document.

The only new substrate is `@plugin/storage` — and it's a thin adapter, not a data substrate.

---

## Verdict-gate implications

Files-as-managed-Documents is largely invisible to all five personas — they just see "an attachment" or "a signed PDF" in the surfaces messaging + matter shell + document graph already provide. The verdict-gate motion is:

- Casey: TIENET and SuccessEd handle file attachments as opaque blobs with separate audit trails. plugin2 puts files in the same audit + disclosure trail as the IEP itself. Casey beats TIENET on "show me everyone who has seen Mia's signed consent — when, why, under what basis" because the question is the same query as "everyone who has seen Mia's IEP."
- Pat: the Tyvek envelope is replaced by a single Files tab where every record about Mia is one tap away, signed-PDFs included. The signed consent she submitted last Tuesday is right there with her name on it.
- Sam: photos of Mia's work and curriculum-publisher PDF lessons live next to the IEP they relate to, in a graph she can navigate. Doesn't have to chase three different folders / email threads / district share drives.
- Dr. Chen: scanned eval result sheets land as file Documents under the eval pipeline, with the consent that authorized them one chip away. Disclosure record proves she only read what she was authorized to read.
- Avery: every file access is a `doc_disclosures` row. The compliance audit becomes a SQL query, not a Tyvek-envelope rummage.

Verdict-delta target: F1 shipped at #1 across all five when the signed-consent + parent-photo-of-work + classroom-video upload + audit-disclosure flows all work end-to-end against `@plugin/storage` filesystem in dev. S3 upgrade is a config switch, not a redesign.
