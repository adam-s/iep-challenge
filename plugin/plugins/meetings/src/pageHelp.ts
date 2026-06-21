/**
 * @plugin/plugin-meetings — page-help contributions.
 *
 * Iter 29 (VC-polish track). Each page in the meetings plugin has
 * a help block that the topbar "?" drawer reads when the user is
 * on that page. The content shape is persona-aware: `default` is
 * the fallback, and per-PersonaKind keys override.
 *
 * Help content is the most-explicit possible demonstration of the
 * persona-awareness thesis — a parent reading "/meetings/[id]/pwn"
 * gets a totally different explanation than the case manager does.
 * VC visitors who scroll through 2-3 help drawers across persona
 * switches see the differentiator the whole product is built on,
 * literally in writing.
 */
import { PageHelpBlueprint } from "@plugin/ui";

export const meetingsListHelp = PageHelpBlueprint.create({
  name: "meetings-list-help",
  pathPattern: "/meetings",
  content: {
    default: {
      title: "Meetings",
      subtitle: "Every ARD meeting visible to you.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Meetings are grouped into three urgency buckets — This week (overdue + next 7 days), Later, and Finalized. Each row shows the student, the scheduled date, and a countdown to the next legal gate (notice / convene / adjourn / sign).",
        },
        {
          heading: "Why the framing changes",
          body: "Switch personas via the topbar dropdown. The same /meetings page reframes for every persona: a parent sees their child's meetings, a teacher sees their classroom, an admin sees the whole building. Same data, different lens.",
        },
      ],
    },
    case_manager: {
      title: "Your caseload",
      subtitle: "Every meeting whose student you case-manage.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Your students grouped by urgency. Anything in 'This week' needs attention — either you've slipped a gate or the next one's coming up. Click a meeting to open its detail.",
        },
        {
          heading: "Your responsibilities here",
          body: "You drive the lifecycle: schedule, send notice, run the meeting, reach consensus, send the PWN. The system tracks the clocks; your job is to act before they slip.",
        },
        {
          heading: "What to try",
          body: "",
          bullets: [
            "Click an overdue row — go to the meeting, send the notice",
            "Open a 'Convene' row near the top — record attendance, advance state",
            "Switch to Pat Rivera (parent) — see what the family sees about these same meetings",
          ],
        },
      ],
    },
    family: {
      title: "Your child's meetings",
      subtitle: "Meetings the team has scheduled or held about your child.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Every meeting connected to your child. Upcoming meetings show when they're scheduled. Past meetings show what was decided.",
        },
        {
          heading: "What's expected of you",
          body: "You're a required member of every IEP meeting — your perspective is the centerpiece. The team coordinates around your availability.",
        },
        {
          heading: "What to do",
          body: "",
          bullets: [
            "Open a meeting to read what the team is proposing",
            "Use the Notices tab to acknowledge formal notices (your ack is timestamped — it doesn't mean you agree)",
            "Use the Consent tab to grant, deny, or revoke consent — your decision is unilateral under IDEA §300.300",
          ],
        },
      ],
    },
    administrator: {
      title: "All meetings",
      subtitle: "Building-wide view (universal visibility).",
      sections: [
        {
          heading: "What you're seeing",
          body: "Every ARD meeting in the system. Universal visibility because your role oversees compliance across the building.",
        },
        {
          heading: "Where to look next",
          body: "The Compliance dashboard (sidebar) tells you about clocks at risk + caseload distribution. Use it to spot trouble before any single case manager surfaces it.",
        },
      ],
    },
    gen_ed_teacher: {
      title: "Your students",
      subtitle: "Meetings for the children you teach in the gen-ed setting.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Only the meetings for students in your classroom. Filtered by the TEACHES relationship — the IEP team includes you because you see the child's gen-ed performance every day.",
        },
        {
          heading: "Your responsibilities",
          body: "You're an IDEA-required member of each IEP team for students in your class. Read accommodations + modifications, attend the meeting, sign your row in the signature ceremony.",
        },
      ],
    },
    special_ed_teacher: {
      title: "Your roster",
      subtitle: "Meetings for the children on your sped roster.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Your full sped roster. As the special education teacher you carry both the goals/services side AND, often, case manager responsibilities.",
        },
        {
          heading: "Where to act",
          body: "Same Meeting view as the case manager. You can take notes during the meeting, contribute to decisions, and sign your role's row at adjournment.",
        },
      ],
    },
    student: {
      title: "Meetings about you",
      subtitle: "What the team has scheduled, decided, and recorded.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Your own meeting record. Once you turn 14 in most states (sooner in some) you become a required member of your own IEP team — and this is your view of it.",
        },
        {
          heading: "What you can do",
          body: "",
          bullets: [
            "Read what the team has decided",
            "See the notices that went to your family",
            "Once we ship the transition-goals surface, you'll be able to co-author your own postsecondary goals here",
          ],
        },
      ],
    },
    auditor: {
      title: "Audit view",
      subtitle: "Read-only universal visibility.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Every meeting in the system. Read-only — auditors never modify state. Use this for state reporting + FAPE compliance review.",
        },
      ],
    },
  },
});

export const studentsListHelp = PageHelpBlueprint.create({
  name: "students-list-help",
  pathPattern: "/students",
  content: {
    default: {
      title: "Students",
      subtitle: "Roster scoped to the relationships you have with each student.",
      sections: [
        {
          heading: "How this list is filtered",
          body: "You don't see every student in the system — you see the ones connected to you through a relationship edge (case-managing, parenting, teaching, or self).",
        },
        {
          heading: "Why this filter exists",
          body: "FERPA + IDEA: educators only access records they have a legitimate educational interest in. This page reflects that scope directly in the data, not just in policy.",
        },
      ],
    },
    case_manager: {
      title: "Your caseload",
      subtitle: "Every student you case-manage.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Students linked to you via the CASE_MANAGES edge. Sorted alphabetically.",
        },
      ],
    },
    family: {
      title: "Your children",
      subtitle: "Students whose IEPs you have a say in.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Your children's IEP records. Click into a child to see their meetings, notices, and decisions.",
        },
      ],
    },
    administrator: {
      title: "All students",
      subtitle: "Every student tracked in the system (universal visibility).",
      sections: [
        {
          heading: "What you're seeing",
          body: "Full roster. As an administrator you have building-wide visibility — but the team members closer to each student (CMs, teachers, parents) own the actual workflows.",
        },
      ],
    },
  },
});

export const complianceHelp = PageHelpBlueprint.create({
  name: "compliance-help",
  pathPattern: "/compliance",
  content: {
    default: {
      title: "Compliance dashboard",
      subtitle: "Building-wide IEP caseload health.",
      sections: [
        {
          heading: "Scope",
          body: "This dashboard is scoped to administrator + auditor personas. Other personas see a different page that explains why they don't have access.",
        },
      ],
    },
    administrator: {
      title: "Compliance dashboard",
      subtitle: "Where to triage first, where the bottlenecks are.",
      sections: [
        {
          heading: "Clocks at risk (top section)",
          body: "Three callouts — Notice overdue, Convene overdue, Finalize pending. Each card lists the actual meetings under it (up to 5), so you can click directly to the offending one instead of paging through a report.",
        },
        {
          heading: "State distribution",
          body: "Histogram of how many meetings sit in each ARD lifecycle state. Reading the shape tells you where the bottleneck is — a tall notice_pending bar means notices going out without follow-through; a tall adjourned_recording bar means signature ceremonies stalling.",
        },
        {
          heading: "Caseload distribution",
          body: "Active meetings per case manager. Imbalances here predict which CM will burn out + which is most likely to slip a clock next.",
        },
        {
          heading: "What to do",
          body: "",
          bullets: [
            "If 'Notice overdue' > 0: click the student name and either send the notice or document why it's waived",
            "If one CM's bar is 2x the next CM's: redistribute caseload at the next staff meeting",
            "Spot a tall reconciled bar? PWNs need sending. Tall adjourned_recording? Signature ceremony stalled.",
          ],
        },
      ],
    },
    auditor: {
      title: "Compliance dashboard",
      subtitle: "Read-only audit view.",
      sections: [
        {
          heading: "What you're seeing",
          body: "Same metrics the administrator sees. Use this to spot patterns for state reporting + FAPE review.",
        },
      ],
    },
  },
});

export const meetingDetailHelp = PageHelpBlueprint.create({
  name: "meeting-detail-help",
  pathPattern: "/meetings/:meetingId",
  content: {
    default: {
      title: "Meeting detail",
      subtitle: "One meeting's full lifecycle.",
      sections: [
        {
          heading: "Sub-tabs",
          body: "Schedule, Notes, Factors, PWN, Consent, Safeguards, Signatures, Audit. Each tab is a sub-workflow with its own legal floor.",
        },
      ],
    },
    family: {
      title: "Meeting about your child",
      subtitle: "The team's record of one meeting.",
      sections: [
        {
          heading: "What you can do here",
          body: "Open the PWN tab to acknowledge formal notices, the Consent tab to grant/deny/revoke consent for evaluation or services, the Signatures tab to sign the agreement at the end.",
        },
        {
          heading: "What you don't see by default",
          body: "Audit details internal to the team (factor consideration, attendance, etc.) are hidden from the Audit tab to reduce noise. You can ask your case manager for the full record.",
        },
      ],
    },
  },
});

export const meetingComplianceHelp = PageHelpBlueprint.create({
  name: "meeting-compliance-help",
  pathPattern: "/meetings/:meetingId/compliance",
  content: {
    default: {
      title: "Compliance",
      subtitle:
        "Four legal sections in one page: notice (§300.503), consent (§300.300), safeguards (§300.504), signatures (§300.321).",
      sections: [
        {
          heading: "Why these are one tab",
          body: "Each section is a federal floor for the meeting. Stacking them in one room shows the relationships — the consent the parent grants triggers the notice the team must send; the safeguards delivery must be acknowledged before signatures close the record.",
        },
      ],
    },
    family: {
      title: "Your record for this meeting",
      subtitle:
        "Notice from the team, your consent, your safeguards acknowledgement, and the signatures that close the meeting.",
      sections: [
        {
          heading: "Notice (PWN)",
          body: "The team's formal written explanation of what they're proposing. Acknowledging records that you received it — it does not mean you agree.",
        },
        {
          heading: "Consent",
          body: "Your decision controls these requests. The school cannot override your choice (IDEA §300.300). You can revoke granted consent at any time.",
        },
        {
          heading: "Safeguards",
          body: "A summary of your rights as a parent. Required by law to be delivered at least once a year.",
        },
        {
          heading: "Sign the agreement",
          body: "Your signature records your position: agree, agree with concerns, or disagree. Dissent is preserved on the record.",
        },
      ],
    },
    case_manager: {
      title: "Meeting compliance",
      subtitle: "Drive the legal floor end-to-end.",
      sections: [
        {
          heading: "Auto-draft from Conversation",
          body: "Decisions recorded in the Conversation tab feed the PWN auto-draft. When the team reaches consensus, the system builds the notice from your tagged decisions; you review + edit + send.",
        },
        {
          heading: "Sequence the team follows",
          body: "",
          bullets: [
            "Present safeguards (annual)",
            "Start consent requests (initial evaluation / initial services)",
            "Draft + send the PWN",
            "Collect signatures (parent + LEA + sped + gen-ed)",
            "Adjourn when every signature is in",
          ],
        },
        {
          heading: "Full activity log",
          body: "Need a forensic view of every event? Use the Audit link inside this page — admin-only.",
        },
      ],
    },
  },
});

export const meetingConversationHelp = PageHelpBlueprint.create({
  name: "meeting-conversation-help",
  pathPattern: "/meetings/:meetingId/conversation",
  content: {
    default: {
      title: "Meeting conversation",
      subtitle: "Real-time decision capture during the meeting.",
      sections: [
        {
          heading: "Topic chips",
          body: "Each decision is tagged: proposed action, explanation, other options, or team note. The chips drive the PWN auto-draft — decisions tagged 'proposed action' flow into the PWN's nature field, 'explanation' into rationale, etc.",
        },
      ],
    },
    case_manager: {
      title: "Notes — the magic moment",
      subtitle: "Record decisions live; the system writes the legal notice for you.",
      sections: [
        {
          heading: "How it works",
          body: "During the meeting, record each decision the team makes. Tag it with one of the four topic chips. When the team is aligned, hit 'Reach consensus + auto-draft PWN' — the system builds the Prior Written Notice from your tagged decisions, grouped by field. Review + edit + send.",
        },
        {
          heading: "Why this matters",
          body: "Every IEP team in the country re-types decisions into a PWN form after the meeting, often days later, often with details forgotten. This eliminates that step — the legal notice IS the team's recorded decisions, grouped by IDEA's required fields.",
        },
      ],
    },
  },
});

export const meetingAuditHelp = PageHelpBlueprint.create({
  name: "meeting-audit-help",
  pathPattern: "/meetings/:meetingId/audit",
  content: {
    default: {
      title: "Audit trail",
      subtitle:
        "Every recorded action on this meeting (admin / case manager / special-ed teacher only).",
      sections: [
        {
          heading: "Use this for",
          body: "State reporting, FAPE audits, due-process review. Every action carries actor + timestamp + policy decision. Parents see their relevant events on the Compliance tab; this page is the forensic superset.",
        },
      ],
    },
  },
});

export const meetingsHelpExtensions = [
  meetingsListHelp,
  studentsListHelp,
  complianceHelp,
  meetingDetailHelp,
  meetingConversationHelp,
  meetingComplianceHelp,
  meetingAuditHelp,
];
