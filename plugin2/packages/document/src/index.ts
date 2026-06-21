export { DocumentApi } from "./api.js";
export { profileBody, profileRecipientIds } from "./profileBody.js";
export { documentApiRef } from "./apiRefs.js";
export type {
  AddVersionInput,
  CreateDocumentInput,
  CreateSignatureRequirementInput,
  RecordAuditInput,
  RecordDisclosureInput,
  SignDocumentInput,
} from "./api.js";
export {
  documentSchemaTables,
  documents,
  documentAudit,
  documentDisclosures,
  documentSignatures,
  documentVersions,
} from "./schema.js";
export type {
  AuditRecord,
  DisclosureBasis,
  DisclosureRecord,
  Document,
  DocumentSignature,
  DocumentVersion,
  SignaturePosture,
} from "./types.js";
export {
  documentTypeExtensionPoint,
} from "./typeDefinition.js";
export type {
  DocumentClassification,
  DocumentTypeDefinition,
} from "./typeDefinition.js";
export { documentRendererExtensionPoint } from "./renderer.js";
export type {
  DocumentRendererDefinition,
  DocumentRenderContext,
} from "./renderer.js";
