import type { DocumentApi } from "@plugin/document";
import type { MatterApi } from "@plugin/matter";
import { ACTIVITY_BY_DOC, DOCUMENTS, MATTERS } from "./mockData.js";

export function seedFromMockData(
  documents: DocumentApi,
  matters: MatterApi,
): {
  readonly matters: number;
  readonly documents: number;
  readonly audit: number;
} {
  // Idempotent per row: insert each seed matter / document only if its
  // id isn't already present. Runtime-added matters (Casey intaking a
  // family, transfer-in flows) survive across restarts; new seed rows
  // land on the next boot without needing a DB wipe.
  for (const matter of Object.values(MATTERS)) {
    if (matters.getMatter(matter.id) !== undefined) continue;
    const identifiers: Record<string, unknown> = {
      grade: matter.grade,
      school: matter.school,
    };
    if (matter.transferIn !== undefined) {
      identifiers["transferIn"] = matter.transferIn;
    }
    if (matter.lastEligibilityDeterminedAt !== undefined) {
      identifiers["lastEligibilityDeterminedAt"] = matter.lastEligibilityDeterminedAt;
    }
    matters.createMatter({
      id: matter.id,
      type: matter.type,
      title: matter.title,
      identifiers,
    });
  }
  for (const doc of Object.values(DOCUMENTS)) {
    if (documents.getDocument(doc.id) !== undefined) continue;
    documents.createDocument({
      id: doc.id,
      matterId: doc.matterId,
      type: doc.type,
      title: doc.title,
      state: doc.state,
      source: doc.source,
      authorPartyId: doc.authorPartyId,
      previewLine: doc.previewLine,
      profile: {
        recipientPartyIds: doc.recipientPartyIds,
        ...(doc.body !== undefined ? { body: doc.body as unknown } : {}),
      },
      createdAt: doc.updatedAt,
      updatedAt: doc.updatedAt,
    });
    // Seed signature requirement rows for IEPs (and any other doc
    // type the mock declares with signatureRequirements). Mark
    // pre-signed slots by calling signDocument after the requirement
    // is created.
    if (doc.signatureRequirements !== undefined) {
      for (const req of doc.signatureRequirements) {
        documents.createSignatureRequirement({
          documentId: doc.id,
          partyId: req.partyId,
          role: req.role,
        });
        if (req.signedAt !== undefined) {
          documents.signDocument({
            documentId: doc.id,
            partyId: req.partyId,
            role: req.role,
            at: req.signedAt,
            ...(req.posture !== undefined ? { posture: req.posture } : {}),
          });
        }
      }
    }
  }
  let auditCount = 0;
  for (const [documentId, template] of Object.entries(ACTIVITY_BY_DOC)) {
    const doc = DOCUMENTS[documentId];
    if (doc === undefined) continue;
    // Skip if the doc itself never landed (e.g. it was already in the
    // DB before this seed pass).
    if (documents.getAuditForDocument(documentId).some(
      (r) => r.eventId === template.eventId && r.at === template.at,
    )) {
      continue;
    }
    documents.recordAudit({
      documentId,
      matterId: doc.matterId,
      pluginId: template.pluginId,
      eventId: template.eventId,
      outcome: template.outcome,
      actorPartyId: template.actorPartyId,
      summary: template.summary,
      at: template.at,
    });
    auditCount += 1;
  }

  
  
  const modifiedLesson = DOCUMENTS["doc-modified-lesson-community"];
  if (modifiedLesson !== undefined && modifiedLesson.body !== undefined) {
    const body = modifiedLesson.body as Readonly<Record<string, unknown>>;
    const mods = (body["modifications"] ?? []) as ReadonlyArray<unknown>;
    if (mods.length >= 2) {
      documents.addVersion({
        documentId: modifiedLesson.id,
        snapshot: {
          recipientPartyIds: modifiedLesson.recipientPartyIds,
          body: { ...body, modifications: mods.slice(0, 1) },
        },
        changeSummary: "first draft (1 modification)",
        createdByPartyId: modifiedLesson.authorPartyId,
        at: "2026-05-22T14:00:00.000Z",
      });
      documents.addVersion({
        documentId: modifiedLesson.id,
        snapshot: {
          recipientPartyIds: modifiedLesson.recipientPartyIds,
          body: { ...body, modifications: mods.slice(0, 3) },
        },
        changeSummary: "added note-taking + discussion mods",
        createdByPartyId: modifiedLesson.authorPartyId,
        at: "2026-05-23T11:30:00.000Z",
      });
    }
  }

  return {
    matters: matters.countMatters(),
    documents: documents.countDocuments(),
    audit: auditCount,
  };
}
