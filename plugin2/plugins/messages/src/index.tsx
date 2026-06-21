import { definePlugin } from "@plugin/core";
import {
  documentApiRef,
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
  type DocumentRendererDefinition,
  type DocumentTypeDefinition,
} from "@plugin/document";
import { directoryApiRef } from "@plugin/plugin-directory";
import { applySqliteSchema } from "@plugin/runtime";
import {
  NavItemBlueprint,
  PageBlueprint,
} from "@plugin/ui";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { MessageApiImpl } from "./api.js";
import { messageApiRef } from "./apiRefs.js";
import { bindMessageApi } from "./binding.js";
import {
  commentOnDocumentFrameworkAction,
  markMessageReadFrameworkAction,
  MESSAGE_POLICIES,
  sendMessageFrameworkAction,
} from "./framework-actions.js";
import { InboxPage } from "./InboxPage.js";
import { MessagesIcon } from "./icons/MessagesIcon.js";
import { inboxTopic } from "./realtime.js";
import { renderMessageBody } from "./MessageRenderer.js";
import { seedMessages } from "./seed.js";
import {
  messagesRelationshipTables,
  messagesTableContribution,
} from "./tables.js";

const MESSAGE_TYPE: DocumentTypeDefinition = {
  id: "message",
  label: "Message",
  classification: "B_communication",
};

const MESSAGE_RENDERER: DocumentRendererDefinition = {
  typeId: "message",
  renderBody: renderMessageBody,
};

const messagesPlugin = definePlugin({
  id: "messages",
  version: "0.0.0",
  consumes: [documentApiRef, directoryApiRef],
  contributes: {
    apiRefs: [messageApiRef],
    tables: messagesTableContribution,
    contributesTo: [
      documentTypeExtensionPoint,
      documentRendererExtensionPoint,
    ],

    
    
    accessControl: {
      policies: [...MESSAGE_POLICIES],
    },
    auditEmitters: [
      "messages.sent",
      "messages.read",
      "messages.commented",
    ],
    realtime: [inboxTopic],
    serverActions: {
      send: sendMessageFrameworkAction,
      markRead: markMessageReadFrameworkAction,
      commentOnDocument: commentOnDocumentFrameworkAction,
    },
    extensions: [
      PageBlueprint.create({
        name: "messages-inbox",
        path: "/messages",
        title: "Messages",
        render: InboxPage,
      }),
      NavItemBlueprint.create({
        name: "nav-messages",
        label: "Messages",
        href: "/messages",
        order: 30,
        icon: MessagesIcon,

        

        visibleTo: [
          "case_manager",
          "special_ed_teacher",
          "gen_ed_teacher",
          "related_service_provider",
          "family",
          "student",
          "administrator",
          "evaluator",
          "auditor",
        ],
      }),
    ],
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    applySqliteSchema(db, messagesRelationshipTables);

    // Partial expression index backing getThread's threadRootDocumentId
    // lookup. The thread key lives in the message Document's JSON profile
    // (substrate doc_documents); without this, getThread is a full scan of
    // every message system-wide. document plugin activates first (messages
    // consumes documentApiRef), so doc_documents exists here.
    db.run(
      sql`CREATE INDEX IF NOT EXISTS idx_msg_thread_root
          ON doc_documents (json_extract(profile, '$.threadRootDocumentId'))
          WHERE type = 'message'`,
    );

    const docs = ctx.api.get(documentApiRef);
    const directory = ctx.api.get(directoryApiRef);
    const api = new MessageApiImpl(db, docs, directory);
    ctx.api.register(messageApiRef, api);
    bindMessageApi(api);

    ctx.extensionPoints.contribute(documentTypeExtensionPoint, MESSAGE_TYPE);
    ctx.extensionPoints.contribute(
      documentRendererExtensionPoint,
      MESSAGE_RENDERER,
    );

    const seedResult = seedMessages(db, docs);

    ctx.logger.info(
      `messages: activated (message type + renderer + page + nav registered; msg_recipients schema applied; api bound; seed ${seedResult.skipped ? "skipped" : String(seedResult.created) + " messages"})`,
    );
  },
});

export default messagesPlugin;
export { messageApiRef } from "./apiRefs.js";
export { CommentRail } from "./CommentRail.js";
// Inbox selector — the page's business logic as a pure, testable view-model
// builder (component-logic-separation.md). Exported so it can be unit-tested
// headless and reused without the page.
export { inboxView, type InboxVM } from "./inboxViewModel.js";
export type {
  CommentInput,
  GetMessageResult,
  ListOpts,
  MessageApi,
  MessageProfile,
  MsgRecipientState,
  SendInput,
  SendResult,
} from "./types.js";
