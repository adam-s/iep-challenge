import type { ReactNode } from "react";
import { createExtensionPoint } from "@plugin/core";
import type { Document } from "./types.js";

export interface DocumentRenderContext {
  readonly personaKind?: string;
}

export interface DocumentRendererDefinition {
  readonly typeId: string;
  readonly renderBody: (
    document: Document,
    ctx: DocumentRenderContext,
  ) => ReactNode;
}

export const documentRendererExtensionPoint = createExtensionPoint<
  DocumentRendererDefinition
>({
  id: "plugin.document.renderer",
});
