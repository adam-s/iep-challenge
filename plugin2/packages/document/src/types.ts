export interface Document {
  readonly id: string;
  readonly matterId: string;
  readonly type: string;
  readonly title: string;
  readonly profile: Readonly<Record<string, unknown>>;
  readonly state: string;
  readonly source: string;
  readonly authorPartyId: string;
  readonly previewLine: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DocumentVersion {
  readonly id: string;
  readonly documentId: string;
  readonly versionN: number;
  readonly snapshot: Readonly<Record<string, unknown>>;
  readonly changeSummary: string | null;
  readonly createdByPartyId: string;
  readonly createdAt: string;
}

export type SignaturePosture =
  | "agree"
  | "agree_with_exceptions"
  | "disagree";

export interface DocumentSignature {
  readonly id: string;
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly requiredBy: string | null;
  readonly signedAt: string | null;
  readonly signatureBlob: string | null;
  // §300.321 posture captured at sign time. Null on unsigned rows
  // and on legacy signed rows seeded before posture existed.
  readonly posture: SignaturePosture | null;
}

export interface AuditRecord {
  readonly recordId: string;
  readonly documentId: string;
  readonly matterId: string;
  readonly pluginId: string;
  readonly eventId: string;
  readonly outcome: "begin" | "success" | "fail";
  readonly actorPartyId: string | null;
  readonly summary: string;
  readonly meta: Readonly<Record<string, unknown>>;
  readonly at: string;
}

export type DisclosureBasis =
  | "legitimate_educational_interest"
  | "parent_self_inspection"
  | "student_self_inspection"
  | "written_consent"
  | "audit"
  | "court_order"
  | "transfer_lea"
  | "medicaid_billing"
  | "research"
  | "correction";

export interface DisclosureRecord {
  readonly recordId: string;
  readonly documentId: string;
  readonly matterId: string;
  readonly studentId: string;
  readonly accessorPartyId: string;
  readonly accessorRole: string;
  readonly basis: DisclosureBasis;
  readonly consentDocumentId: string | null;
  readonly meta: Readonly<Record<string, unknown>>;
  readonly at: string;
}
