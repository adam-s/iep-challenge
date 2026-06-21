export type ChatMessage = {
  id: string;
  authorId: string; // matches staff.id, or "fam-elena" / "fam-mei" for families
  body: string;
  sentAt: string; // ISO
  readBy?: string[];
};

export type ChatConversation = {
  id: string;
  kind: "team" | "dm" | "broadcast";
  title: string;
  subtitle?: string;
  participantIds: string[]; // staff ids + family pseudo-ids
  unreadCount: number;
  lastActiveAt: string; // ISO
  pinned?: boolean;
  messages: ChatMessage[];
};

export const chatConversations: ChatConversation[] = [
  {
    id: "team-alex",
    kind: "team",
    title: "Alex R. — plan team",
    subtitle: "5 members · case manager, teachers, speech, school psych",
    participantIds: ["ar", "sc", "mj", "lt", "dk"],
    unreadCount: 2,
    lastActiveAt: "2026-05-13T09:14:00Z",
    pinned: true,
    messages: [
      {
        id: "c-1",
        authorId: "sc",
        body: "Running record is in. Alex moved from level N to level P this quarter — biggest jump of the year.",
        sentAt: "2026-05-13T08:40:00Z",
        readBy: ["ar"],
      },
      {
        id: "c-2",
        authorId: "ar",
        body: "Beautiful. Lena, what's your read on the fluency vs. comprehension split right now?",
        sentAt: "2026-05-13T08:51:00Z",
        readBy: ["sc", "lt"],
      },
      {
        id: "c-3",
        authorId: "lt",
        body: "Comprehension caught up. I'd shift the fluency goal target up a level for next year.",
        sentAt: "2026-05-13T09:02:00Z",
      },
      {
        id: "c-4",
        authorId: "mj",
        body: "Cosigning. In gen-ed he's volunteering to read aloud which he never used to do.",
        sentAt: "2026-05-13T09:14:00Z",
      },
    ],
  },
  {
    id: "dm-elena",
    kind: "dm",
    title: "Elena Rivera (parent)",
    subtitle: "Alex R.'s parent · preferred email",
    participantIds: ["ar", "fam-elena"],
    unreadCount: 0,
    lastActiveAt: "2026-05-12T16:30:00Z",
    messages: [
      {
        id: "d-1",
        authorId: "fam-elena",
        body: "Hi Adam — quick one, will the speech therapist be at the annual review?",
        sentAt: "2026-05-12T16:18:00Z",
        readBy: ["ar"],
      },
      {
        id: "d-2",
        authorId: "ar",
        body: "Yes — Lena's confirmed. Marco can also call in if dates change last-minute.",
        sentAt: "2026-05-12T16:30:00Z",
        readBy: ["fam-elena"],
      },
    ],
  },
  {
    id: "team-jordan",
    kind: "team",
    title: "Jordan P. — evaluation team",
    subtitle: "Functional assessment in progress",
    participantIds: ["ar", "dk", "mj"],
    unreadCount: 1,
    lastActiveAt: "2026-05-13T07:55:00Z",
    messages: [
      {
        id: "j-1",
        authorId: "dk",
        body: "First observation done. Two more this week and one next, then I can have a draft summary by Friday.",
        sentAt: "2026-05-12T14:22:00Z",
        readBy: ["ar"],
      },
      {
        id: "j-2",
        authorId: "ar",
        body: "Friday works. Foster placement is new — flagging that for the team.",
        sentAt: "2026-05-12T14:40:00Z",
        readBy: ["dk", "mj"],
      },
      {
        id: "j-3",
        authorId: "mj",
        body: "Front-loading is helping. Reset visits down to 1× a week from 4×.",
        sentAt: "2026-05-13T07:55:00Z",
      },
    ],
  },
  {
    id: "broadcast-may",
    kind: "broadcast",
    title: "Lincoln Elementary · case-management channel",
    subtitle: "Read-only · district coordinator posts weekly",
    participantIds: ["rm", "ar", "sc", "mj", "lt", "dk", "pn", "jh"],
    unreadCount: 0,
    lastActiveAt: "2026-05-12T10:00:00Z",
    messages: [
      {
        id: "b-1",
        authorId: "rm",
        body: "Year-end compliance checklist is out — sign-off items flagged in red. Three weeks to clear them.",
        sentAt: "2026-05-12T10:00:00Z",
      },
    ],
  },
];
