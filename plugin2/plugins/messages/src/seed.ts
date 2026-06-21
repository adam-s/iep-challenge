/**
 * seedMessages — dev/demo seed. Inserts a handful of demo threads so
 * the inbox isn't empty on first load. Idempotent: skips when any
 * `message`-type Documents already exist in the database.
 *
 * Real prod data flows through `MessageApi.send` (via the composer or
 * a domain-plugin caller); this seed exists ONLY so the persona-
 * picker tour and snapshot capture have something to show.
 */
import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import {
  documents as documentsTable,
  type DocumentApi,
} from "@plugin/document";
import { msgRecipients } from "./tables.js";
import type { MessageProfile } from "./types.js";

interface SeedMessage {
  readonly id: string;
  readonly matterId: string;
  readonly authorPartyId: string;
  readonly recipientPartyIds: readonly string[];
  readonly subject: string;
  readonly body: string;
  readonly createdAt: string;
  readonly threadRootId?: string; 
  readonly parentDocumentId?: string;
  readonly attachedDocumentIds?: readonly string[];
}

const SEEDS: readonly SeedMessage[] = [
  {
    id: "msg-seed-001",
    matterId: "demo-001",
    authorPartyId: "party-marisol",
    recipientPartyIds: ["pat-rivera", "party-jennifer"],
    subject: "IEP meeting scheduled for December 9",
    body:
      "Hi — we have Jasmine's annual IEP meeting scheduled for Tuesday Dec 9 at 2:30pm in the Riverstone main conference room. " +
      "I'll send a calendar invite separately. Please let me know if you need an interpreter or any accommodations.\n\n" +
      "We'll review progress on her current goals, discuss the eval results, and plan services for the next year.",
    createdAt: "2025-12-02T16:30:00Z",
  },
  {
    id: "msg-seed-002",
    matterId: "demo-001",
    authorPartyId: "pat-rivera",
    recipientPartyIds: ["party-marisol"],
    subject: "Re: IEP meeting scheduled for December 9",
    body:
      "Thanks Marisol — Tuesday works for us. I'll be there in person; my husband may join by phone.\n\n" +
      "One question: will Sam (her SPED teacher) be at the meeting? I'd like to ask about how the new reading accommodation is going.",
    createdAt: "2025-12-02T19:14:00Z",
    threadRootId: "msg-seed-001",
    parentDocumentId: "msg-seed-001",
  },
  {
    id: "msg-seed-003",
    matterId: "demo-001",
    authorPartyId: "party-system",
    recipientPartyIds: ["pat-rivera", "party-jennifer"],
    subject: "Reminder: Procedural safeguards available to review",
    body:
      "This is an automated reminder. The Notice of Procedural Safeguards was issued on 12/08/2025. " +
      "You can review it in your Documents tab at any time.\n\n" +
      "If you have questions about your rights under IDEA, you can contact the Parent Training & Information Center (PTI) at the number on the notice.",
    createdAt: "2025-12-08T09:00:00Z",
  },
  {
    id: "msg-seed-004",
    matterId: "demo-001",
    authorPartyId: "sam-davies",
    recipientPartyIds: ["casey-liu", "party-marisol"],
    subject: "Quick question about Jasmine's reading accommodation A.4",
    body:
      "Hey — when Jasmine takes the social-studies quiz Thursday, should A.4 (preferential seating + chunked reading) apply, " +
      "or just the testing-specific accommodations? Want to make sure I deliver what's in the IEP.",
    createdAt: "2025-12-10T14:22:00Z",
  },

  

  {
    id: "msg-seed-005",
    matterId: "demo-001",
    authorPartyId: "party-marisol",
    recipientPartyIds: ["pat-rivera", "party-jennifer"],
    subject: "Draft PWN for review — service-minute change",
    body:
      "Pat — attaching the draft Prior Written Notice for the proposed change to Jasmine's pull-out math minutes. " +
      "Please read it through before our meeting on Tuesday so we can talk through any questions you have. " +
      "There's no signature required yet — just review.",
    createdAt: "2025-12-05T11:00:00Z",
    attachedDocumentIds: ["doc-pwn-draft"],
  },

  

  {
    id: "msg-seed-006",
    matterId: "demo-001",
    authorPartyId: "sam-davies",
    recipientPartyIds: ["casey-liu", "party-marisol", "pat-rivera", "party-jennifer"],
    subject:
      "Question about goal §3.1: should the grade-level scaffolding apply during reading interventions too, or only core?",
    body:
      "Looking at goal §3.1 — should the grade-level scaffolding apply during reading interventions too, or only core instruction? " +
      "Trying to make sure my Tier-2 group time mirrors what's in the IEP.",
    createdAt: "2025-12-11T08:45:00Z",
    parentDocumentId: "doc-iep-2025",
    threadRootId: "doc-iep-2025",
  },

  // ─── Ji-min Park (overdue annual review) ─────────────────────────
  // Tense thread: parent has been asking for a meeting; the prior IEP
  // expired three days ago.
  {
    id: "msg-jimin-001",
    matterId: "matter-jimin",
    authorPartyId: "party-soojin",
    recipientPartyIds: ["casey-liu"],
    subject: "Ji-min's annual review — when?",
    body:
      "Hi Casey — I haven't heard back from you about Ji-min's annual review. " +
      "Her current IEP expires this week and I want to make sure we don't have a gap. " +
      "Can we get a date on the calendar this week or early next?\n\n" +
      "Soo-jin",
    createdAt: "2026-05-19T08:12:00Z",
  },
  {
    id: "msg-jimin-002",
    matterId: "matter-jimin",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["party-soojin"],
    subject: "Re: Ji-min's annual review — when?",
    body:
      "Soo-jin — apologies for the delay. I'm finalizing the team availability today and will send the meeting notice this afternoon. " +
      "In the meantime, services on Ji-min's current IEP continue as-is per stay-put. I'll have a date for you by EOD.\n\n" +
      "Casey",
    createdAt: "2026-05-19T13:40:00Z",
    threadRootId: "msg-jimin-001",
    parentDocumentId: "msg-jimin-001",
  },
  {
    id: "msg-jimin-003",
    matterId: "matter-jimin",
    authorPartyId: "party-soojin",
    recipientPartyIds: ["casey-liu"],
    subject: "Re: Ji-min's annual review — when?",
    body:
      "Thanks Casey — I appreciate it. Just so I know what to expect: are we going to be late on the annual? " +
      "I want to understand what that means for her services if it slips into June.",
    createdAt: "2026-05-25T19:02:00Z",
    threadRootId: "msg-jimin-001",
    parentDocumentId: "msg-jimin-002",
  },
  {
    id: "msg-jimin-004",
    matterId: "matter-jimin",
    authorPartyId: "sam-davies",
    recipientPartyIds: ["casey-liu"],
    subject: "Heads up — Ji-min asking about summer services",
    body:
      "Quick FYI — Ji-min asked me this morning whether her writing pull-out continues into the summer. " +
      "I told her we'd talk about ESY at the upcoming meeting. Just wanted to flag in case it comes up with Pat too.",
    createdAt: "2026-05-22T15:18:00Z",
  },

  // ─── Diego Vásquez (annual review this week) ─────────────────────
  {
    id: "msg-diego-001",
    matterId: "matter-diego",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["party-rosa"],
    subject: "Diego — annual IEP meeting Mon June 1",
    body:
      "Hi Rosa — confirming Diego's annual IEP meeting for Monday June 1 at 9:30am, Mariposa Elementary conference room.\n\n" +
      "I've sent the formal Notice of Meeting separately. Please let me know if you need an interpreter; Diego's gen-ed teacher " +
      "will also join.",
    createdAt: "2026-05-24T11:05:00Z",
  },
  {
    id: "msg-diego-002",
    matterId: "matter-diego",
    authorPartyId: "party-rosa",
    recipientPartyIds: ["casey-liu"],
    subject: "Re: Diego — annual IEP meeting Mon June 1",
    body:
      "Got it, thanks. We'll both be there in person. " +
      "One question — can we add a discussion about him moving to a different small-group reading time? " +
      "Mornings have been rough.",
    createdAt: "2026-05-24T14:30:00Z",
    threadRootId: "msg-diego-001",
    parentDocumentId: "msg-diego-001",
  },
  {
    id: "msg-diego-003",
    matterId: "matter-diego",
    authorPartyId: "sam-davies",
    recipientPartyIds: ["casey-liu"],
    subject: "Progress data ready for Diego's meeting",
    body:
      "I've uploaded Diego's Q4 progress data to his file. " +
      "Reading goal: at 78% of target; math computation: met early; " +
      "self-advocacy goal: data is mixed — we should talk about whether to rewrite or extend.",
    createdAt: "2026-05-26T16:00:00Z",
  },

  // ─── Yusuf Karim (annual review this month + 3-yr reeval) ────────
  {
    id: "msg-yusuf-001",
    matterId: "matter-yusuf",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["party-layla"],
    subject: "Yusuf — combined annual + 3-yr reevaluation meeting",
    body:
      "Hi Layla — Yusuf's annual review and his three-year reevaluation both land in mid-June. " +
      "I'd like to combine them into one meeting if you're comfortable with that — it's less time for you " +
      "and lets the team look at progress and re-eligibility together.\n\n" +
      "I'll need a signed Consent to Reevaluate from you before we begin the eval testing. " +
      "I'll send the form this week.",
    createdAt: "2026-05-21T10:00:00Z",
  },
  {
    id: "msg-yusuf-002",
    matterId: "matter-yusuf",
    authorPartyId: "party-layla",
    recipientPartyIds: ["casey-liu"],
    subject: "Re: Yusuf — combined annual + 3-yr reevaluation",
    body:
      "Combining works for us. Two questions: (1) Will Yusuf be pulled out of class for testing? " +
      "(2) Can I see the list of assessments before I sign the consent? I want to know what's being measured.",
    createdAt: "2026-05-21T17:32:00Z",
    threadRootId: "msg-yusuf-001",
    parentDocumentId: "msg-yusuf-001",
  },
  {
    id: "msg-yusuf-003",
    matterId: "matter-yusuf",
    authorPartyId: "priya-chen",
    recipientPartyIds: ["casey-liu", "party-layla"],
    subject: "Reevaluation plan attached — Yusuf",
    body:
      "Layla, Casey — I've drafted the REED (Review of Existing Evaluation Data) plan for Yusuf. " +
      "It lists the assessments I'd propose, the data we already have, and the testing windows. " +
      "Layla, your questions about pull-out timing are answered on page 2.\n\n" +
      "Once you've reviewed, please let me know if you'd like changes before I send the formal consent.",
    createdAt: "2026-05-23T13:45:00Z",
    threadRootId: "msg-yusuf-001",
    parentDocumentId: "msg-yusuf-002",
  },

  // ─── Aiyana Begay (transfer-in, stopgap clock running) ──────────
  {
    id: "msg-aiyana-001",
    matterId: "matter-aiyana",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["party-doreen"],
    subject: "Welcome to Mariposa — Aiyana's transfer-in",
    body:
      "Hi Doreen — welcome to Mariposa Elementary. I'm Aiyana's case manager. " +
      "We received Aiyana's IEP from Window Rock USD and we're providing services comparable to that IEP " +
      "through June 3 (the 30-day stopgap under §300.323(e)).\n\n" +
      "Before that date we need to decide together: do we adopt the Window Rock IEP as-is, or do we " +
      "convene the team to write a new one? Either is fine — happy to talk through what each means.",
    createdAt: "2026-05-04T09:30:00Z",
  },
  {
    id: "msg-aiyana-002",
    matterId: "matter-aiyana",
    authorPartyId: "party-doreen",
    recipientPartyIds: ["casey-liu"],
    subject: "Re: Welcome to Mariposa — Aiyana's transfer-in",
    body:
      "Thanks Casey. The Window Rock IEP was working well for her — I'd lean toward adopting it for now. " +
      "Can we revisit in the fall if anything isn't fitting at Mariposa?",
    createdAt: "2026-05-06T15:20:00Z",
    threadRootId: "msg-aiyana-001",
    parentDocumentId: "msg-aiyana-001",
  },

  // ─── Aaliyah Johnson (10th grade, transition planning) ──────────
  {
    id: "msg-aaliyah-001",
    matterId: "matter-aaliyah",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    subject: "Aaliyah — transition assessment results in",
    body:
      "Pat — the transition assessment Aaliyah took in March came back. The counselor is happy to walk you " +
      "through the results, especially the postsecondary goals piece (§300.320(b)).\n\n" +
      "We've baked the recommendations into her current IEP under transition services. No annual review " +
      "needed yet — her IEP runs through February.",
    createdAt: "2026-03-22T11:00:00Z",
  },
  {
    id: "msg-aaliyah-002",
    matterId: "matter-aaliyah",
    authorPartyId: "pat-rivera",
    recipientPartyIds: ["casey-liu"],
    subject: "Re: Aaliyah — transition assessment results",
    body:
      "Thanks. She's been asking about the college-prep tutoring track — is that something we can add " +
      "as a transition service, or does it need to wait for the annual review?",
    createdAt: "2026-03-23T08:45:00Z",
    threadRootId: "msg-aaliyah-001",
    parentDocumentId: "msg-aaliyah-001",
  },
  {
    id: "msg-aaliyah-003",
    matterId: "matter-aaliyah",
    authorPartyId: "casey-liu",
    recipientPartyIds: ["pat-rivera"],
    subject: "Re: Aaliyah — transition assessment results",
    body:
      "Good question. An amendment by agreement (§300.324(a)(4)) lets us add a service without a full meeting " +
      "if you and the team are aligned. I'll draft language and send it over — you can consent or ask " +
      "to convene the team. Either is fine.",
    createdAt: "2026-03-23T16:10:00Z",
    threadRootId: "msg-aaliyah-001",
    parentDocumentId: "msg-aaliyah-002",
  },
];

export interface SeedResult {
  readonly created: number;
  readonly skipped: boolean;
}

export function seedMessages(
  db: BetterSQLite3Database,
  docs: DocumentApi,
): SeedResult {

  
  
  const present = new Set(
    db
      .select({ id: documentsTable.id })
      .from(documentsTable)
      .where(eq(documentsTable.type, "message"))
      .all()
      .map((r) => r.id),
  );
  if (SEEDS.every((s) => present.has(s.id))) {
    return { created: 0, skipped: true };
  }

  let created = 0;
  for (const seed of SEEDS) {
    if (present.has(seed.id)) continue;
    const threadRootId = seed.threadRootId ?? seed.id;
    const profile: MessageProfile = {
      body: seed.body,
      recipientPartyIds: [...seed.recipientPartyIds],
      threadRootDocumentId: threadRootId,
      ...(seed.parentDocumentId !== undefined
        ? { parentDocumentId: seed.parentDocumentId }
        : {}),
      ...(seed.attachedDocumentIds !== undefined &&
      seed.attachedDocumentIds.length > 0
        ? { attachedDocumentIds: [...seed.attachedDocumentIds] }
        : {}),
      ...(seed.authorPartyId === "party-system"
        ? { meta: { generatedBy: "system" } }
        : {}),
    };
    docs.createDocument({
      id: seed.id,
      matterId: seed.matterId,
      type: "message",
      title: seed.subject,
      profile: profile as unknown as Readonly<Record<string, unknown>>,
      state: "sent",
      source:
        seed.authorPartyId === "party-system" ? "district" : "school",
      authorPartyId: seed.authorPartyId,
      previewLine: seed.body.split("\n")[0]?.slice(0, 117) ?? "",
      createdAt: seed.createdAt,
      updatedAt: seed.createdAt,
    });
    for (const partyId of seed.recipientPartyIds) {
      db.insert(msgRecipients)
        .values({
          documentId: seed.id,
          partyId,
          role: "to",
          deliveredAt: seed.createdAt,
          readAt: null,
          pinnedAt: null,
          snoozedUntil: null,
          archivedAt: null,
        })
        .run();
    }
    docs.recordAudit({
      documentId: seed.id,
      matterId: seed.matterId,
      pluginId: "messages",
      eventId: "message.sent",
      outcome: "success",
      actorPartyId: seed.authorPartyId,
      summary: `sent message to ${String(seed.recipientPartyIds.length)} recipient(s)`,
      meta: { threadRootId, seeded: true },
      at: seed.createdAt,
    });
    created += 1;
  }
  return { created, skipped: false };
}
