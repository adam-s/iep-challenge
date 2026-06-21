import type { Document } from "@plugin/document";

export interface MsgRecipientState {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: "to" | "cc";
  readonly deliveredAt: string;
  readonly readAt: string | null;
  readonly pinnedAt: string | null;
  readonly snoozedUntil: string | null;
  readonly archivedAt: string | null;
}

export interface MessageProfile {
  readonly body: string;
  readonly recipientPartyIds: readonly string[];
   
  readonly parentDocumentId?: string;
   
  readonly threadRootDocumentId?: string;
   
  readonly attachedDocumentIds?: readonly string[];
   
  readonly referencedDocumentIds?: readonly string[];
   
  readonly meta?: Readonly<Record<string, unknown>>;
}

export interface SendInput {
  readonly matterId: string;
  readonly authorPartyId: string;
   
  readonly recipientPartyIds: readonly string[];
   
  readonly subject?: string;
  readonly body: string;
  readonly parentDocumentId?: string;
  readonly attachedDocumentIds?: readonly string[];
  readonly referencedDocumentIds?: readonly string[];
  readonly meta?: Readonly<Record<string, unknown>>;
}

export interface SendResult {
  readonly messageId: string;
  readonly threadRootId: string;
}

export interface GetMessageResult {
  readonly document: Document;
  readonly recipients: readonly MsgRecipientState[];
  readonly viewerState?: MsgRecipientState;
}

export interface ListOpts {
  readonly limit?: number;
}

export interface CommentInput {
  readonly documentId: string;
  readonly authorPartyId: string;
  readonly body: string;
  readonly attachedDocumentIds?: readonly string[];
}

export interface ReplyInput {
  readonly parentMessageId: string;
  readonly authorPartyId: string;
  readonly body: string;
  readonly attachedDocumentIds?: readonly string[];
}

export interface ForwardInput {
  readonly forwardedMessageId: string;
  readonly authorPartyId: string;
  readonly newRecipientPartyIds: readonly string[];
   
  readonly bodyPrefix?: string;
  readonly attachedDocumentIds?: readonly string[];
}

export interface MessageApi {
   
  send(input: SendInput): Promise<SendResult>;

  reply(input: ReplyInput): Promise<SendResult>;

  replyAll(input: ReplyInput): Promise<SendResult>;

  forward(input: ForwardInput): Promise<SendResult>;

  commentOnDocument(input: CommentInput): Promise<SendResult>;

  getMessage(
    messageId: string,
    viewerPartyId?: string,
  ): Promise<GetMessageResult | undefined>;

  // Batched unread check: the subset of documentIds that are unread for
  // this party. One query, for the inbox unread column (vs getMessage per
  // thread row).
  listUnreadDocumentIds(
    partyId: string,
    documentIds: readonly string[],
  ): Promise<ReadonlySet<string>>;

  listInbox(
    partyId: string,
    opts?: ListOpts,
  ): Promise<readonly Document[]>;

  listOutbox(
    partyId: string,
    opts?: ListOpts,
  ): Promise<readonly Document[]>;

  getThread(threadRootId: string): Promise<readonly Document[]>;

  // Recipient-scoped thread read for the inbox: only messages the viewer
  // authored or received. getThread() is recipient-blind (it backs
  // document comments, gated by document.read); the inbox must additionally
  // enforce that matter.read does not equal recipient-scope.
  getThreadForViewer(
    threadRootId: string,
    viewerPartyId: string,
  ): Promise<readonly Document[]>;

  markRead(
    messageId: string,
    partyId: string,
    accessorRole?: string,
  ): Promise<void>;
}
