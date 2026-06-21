import type { ReactNode } from "react";
import { definePlugin } from "@plugin/core";
import {
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
  profileBody,
  type Document,
  type DocumentRendererDefinition,
  type DocumentTypeDefinition,
} from "@plugin/document";
import { KeyValueField } from "@plugin/ui";
import styles from "./LessonBody.module.css";

const LESSON_TYPE: DocumentTypeDefinition = {
  id: "lesson",
  label: "Lesson",
  classification: "C_curriculum",
};

const LESSON_KEYS = [
  "publisher",
  "objective",
  "standardsCited",
  "materials",
  "procedure",
  "formativeCheck",
  "homework",
] as const;

const LESSON_LABELS: Record<(typeof LESSON_KEYS)[number], string> = {
  publisher: "Source",
  objective: "Learning objective",
  standardsCited: "Standards cited",
  materials: "Materials",
  procedure: "Procedure",
  formativeCheck: "Formative check",
  homework: "Homework",
};

function LessonBody({ document }: { document: Document }): ReactNode {
  const body = profileBody<Record<string, string>>(document);
  return (
    <div className={styles.body}>
      {LESSON_KEYS.map((key) => (
        <KeyValueField
          key={key}
          label={LESSON_LABELS[key]}
          value={body[key] ?? "—"}
          prose
        />
      ))}
    </div>
  );
}

const LESSON_RENDERER: DocumentRendererDefinition = {
  typeId: "lesson",
  renderBody: (document) => <LessonBody document={document} />,
};

const lessonPlugin = definePlugin({
  id: "lesson",
  version: "0.0.0",
  contributes: {
    contributesTo: [documentTypeExtensionPoint, documentRendererExtensionPoint],
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(documentTypeExtensionPoint, LESSON_TYPE);
    ctx.extensionPoints.contribute(
      documentRendererExtensionPoint,
      LESSON_RENDERER,
    );
    ctx.logger.info("lesson: contributed type + body renderer");
  },
});

export default lessonPlugin;
