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
import { Eyebrow, KeyValueField, Text } from "@plugin/ui";
import styles from "./ModifiedLessonBody.module.css";

const MODIFIED_LESSON_TYPE: DocumentTypeDefinition = {
  id: "modified_lesson",
  label: "Modified Lesson",
  classification: "C_curriculum",
};

interface ModificationItem {
  readonly area: string;
  readonly original: string;
  readonly modified: string;
  readonly citation: string;
}

interface ModifiedLessonBodyShape {
  readonly sourceLessonId?: string;
  readonly sourceIepId?: string;
  readonly modifications?: readonly ModificationItem[];
  readonly accommodationReminders?: readonly string[];
}

function ModifiedLessonBody({
  document,
}: {
  document: Document;
}): ReactNode {
  const body = profileBody<ModifiedLessonBodyShape>(document);
  const mods = body.modifications ?? [];
  const reminders = body.accommodationReminders ?? [];
  return (
    <div className={styles.body}>
      {(body.sourceLessonId !== undefined || body.sourceIepId !== undefined) && (
        <KeyValueField
          label="Derived from"
          value={[body.sourceLessonId, body.sourceIepId]
            .filter((s): s is string => s !== undefined)
            .join("  ·  ") || "—"}
          prose
        />
      )}

      <section className={styles.section}>
        <Eyebrow>Modifications · {String(mods.length)}</Eyebrow>
        {mods.length === 0 ? (
          <Text role="meta" as="p">
            <em>No modifications generated yet.</em>
          </Text>
        ) : (
          <ol className={styles.modList}>
            {mods.map((m, i) => (
              <li key={i} className={styles.modItem}>
                <div className={styles.modArea}>{m.area}</div>
                <div className={styles.modLine}>
                  <Text role="prose" as="span" color="var(--ui-muted)">
                    Original:{" "}
                  </Text>
                  {m.original}
                </div>
                <div className={styles["modLine--tight"]}>
                  <Text role="prose" as="span" color="var(--ui-muted)">
                    Modified:{" "}
                  </Text>
                  {m.modified}
                </div>
                <div className={styles.modLine}>
                  <Text role="meta" as="span">
                    <em>Grounded in IEP → </em>
                  </Text>
                  <Text role="meta" as="span" color="var(--ui-ink-soft)">
                    {m.citation}
                  </Text>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {reminders.length > 0 && (
        <section className={styles.reminderSection}>
          <Eyebrow>Accommodation reminders</Eyebrow>
          <ul className={styles.reminderList}>
            {reminders.map((r, i) => (
              <li key={i} className={styles.reminderItem}>
                {r}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const MODIFIED_LESSON_RENDERER: DocumentRendererDefinition = {
  typeId: "modified_lesson",
  renderBody: (document) => <ModifiedLessonBody document={document} />,
};

const modifiedLessonPlugin = definePlugin({
  id: "modified-lesson",
  version: "0.0.0",
  contributes: {
    contributesTo: [documentTypeExtensionPoint, documentRendererExtensionPoint],
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(
      documentTypeExtensionPoint,
      MODIFIED_LESSON_TYPE,
    );
    ctx.extensionPoints.contribute(
      documentRendererExtensionPoint,
      MODIFIED_LESSON_RENDERER,
    );
    ctx.logger.info("modified-lesson: contributed type + body renderer");
  },
});

export default modifiedLessonPlugin;
