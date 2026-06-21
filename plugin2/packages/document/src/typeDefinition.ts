import { createExtensionPoint } from "@plugin/core";

export type DocumentClassification =
  | "A_legal"
  | "B_communication"
  | "C_curriculum"
  | "D_reference";

export interface DocumentTypeDefinition {
  readonly id: string;
  readonly label: string;
  readonly classification: DocumentClassification;
}

export const documentTypeExtensionPoint = createExtensionPoint<
  DocumentTypeDefinition
>({
  id: "plugin.document.type",
});
