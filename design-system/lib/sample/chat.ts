// Chat sample data — team threads + family DMs. Denormalized (author info inline)
// and ported from the prototype; fictional fixtures. "Me" = Aisha Roberts (AR).

export type ChatAuthor = { name: string; initials: string; role: string };
export type ChatMessage = {
  id: string;
  author: ChatAuthor;
  isMe?: boolean;
  body: string;
  when: string;
  readByCount?: number;
};
export type ChatConversation = {
  id: string;
  kind: "team" | "dm" | "broadcast";
  title: string;
  subtitle?: string;
  participants: string[];
  unreadCount: number;
  when: string;
  messages: ChatMessage[];
};

const me: ChatAuthor = { name: "Aisha Roberts", initials: "AR", role: "Case manager" };
const sc: ChatAuthor = { name: "Sarah Choi", initials: "SC", role: "Teacher" };
const mj: ChatAuthor = { name: "Marcus Jensen", initials: "MJ", role: "Resource teacher" };
const lt: ChatAuthor = { name: "Lena Torres", initials: "LT", role: "Speech-language pathologist" };
const dk: ChatAuthor = { name: "Devon Kim", initials: "DK", role: "School psychologist" };
const rm: ChatAuthor = { name: "Rita Moreno", initials: "RM", role: "District coordinator" };
const elena: ChatAuthor = { name: "Elena Rivera", initials: "ER", role: "Family" };

export const chatConversations: ChatConversation[] = [
  {
    id: "team-alex",
    kind: "team",
    title: "Alex R. — plan team",
    subtitle: "5 members · case manager, teachers, speech, school psych",
    participants: ["AR", "SC", "MJ", "LT", "DK"],
    unreadCount: 2,
    when: "9:14 am",
    messages: [
      { id: "c-1", author: sc, body: "Running record is in. Alex moved from level N to level P this quarter — biggest jump of the year.", when: "8:40 am" },
      { id: "c-2", author: me, isMe: true, body: "Beautiful. Lena, what's your read on the fluency vs. comprehension split right now?", when: "8:51 am", readByCount: 2 },
      { id: "c-3", author: lt, body: "Comprehension caught up. I'd shift the fluency goal target up a level for next year.", when: "9:02 am" },
      { id: "c-4", author: mj, body: "Cosigning. In gen-ed he's volunteering to read aloud which he never used to do.", when: "9:14 am" },
    ],
  },
  {
    id: "dm-elena",
    kind: "dm",
    title: "Elena Rivera (parent)",
    subtitle: "Alex R.'s parent · preferred email",
    participants: ["AR", "ER"],
    unreadCount: 0,
    when: "Yesterday",
    messages: [
      { id: "d-1", author: elena, body: "Hi Aisha — quick one, will the speech therapist be at the annual review?", when: "4:18 pm" },
      { id: "d-2", author: me, isMe: true, body: "Yes — Lena's confirmed. Marco can also call in if dates change last-minute.", when: "4:30 pm", readByCount: 1 },
    ],
  },
  {
    id: "team-jordan",
    kind: "team",
    title: "Jordan P. — evaluation team",
    subtitle: "Functional assessment in progress",
    participants: ["AR", "DK", "MJ"],
    unreadCount: 1,
    when: "7:55 am",
    messages: [
      { id: "j-1", author: dk, body: "First observation done. Two more this week and one next, then I can have a draft summary by Friday.", when: "Mon" },
      { id: "j-2", author: me, isMe: true, body: "Friday works. Foster placement is new — flagging that for the team.", when: "Mon", readByCount: 2 },
      { id: "j-3", author: mj, body: "Front-loading is helping. Reset visits down to 1× a week from 4×.", when: "7:55 am" },
    ],
  },
  {
    id: "broadcast-may",
    kind: "broadcast",
    title: "Lincoln Elementary · case-management channel",
    subtitle: "Read-only · district coordinator posts weekly",
    participants: ["RM", "AR", "SC", "MJ", "LT", "DK", "PN", "JH"],
    unreadCount: 0,
    when: "Mon",
    messages: [
      { id: "b-1", author: rm, body: "Year-end compliance checklist is out — sign-off items flagged in red. Three weeks to clear them.", when: "Mon" },
    ],
  },
];
