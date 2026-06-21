// People sample data — the directory a case manager works from. The people
// around a case: students, their families/guardians, the evaluators and
// teachers on the team, related-service providers, and administrators.
// Fictional, ethics-compliant fixtures; person-first language throughout.

export type PersonRole =
  | "Student"
  | "Family"
  | "Teacher"
  | "Evaluator"
  | "Service provider"
  | "Administrator";

export type PersonMessage = { from: string; when: string; preview: string };
export type PersonMeeting = { title: string; when: string; role: string };
export type PersonDocument = { name: string; kind: string; when: string };

export type Person = {
  id: string;
  initials: string;
  name: string;
  role: PersonRole;
  // One-line role context shown under the name (grade + school, agency, title).
  org: string;
  pronouns?: string;
  email?: string;
  phone?: string;
  // Free-form, person-first summary for the Overview tab.
  about: string;
  // Linked records — the "Related" block. Label + value (e.g. a linked student).
  related: { label: string; value: string }[];
  messages: PersonMessage[];
  meetings: PersonMeeting[];
  documents: PersonDocument[];
};

export const people: Person[] = [
  {
    id: "alex-rivera",
    initials: "AR",
    name: "Alex Rivera",
    role: "Student",
    org: "Grade 4 · Lincoln Elementary",
    pronouns: "they/them",
    email: "alex.rivera@student.k12",
    about:
      "Reading and written-expression goals; annual review coming up in May. Makes strong progress in small-group instruction and with extended time.",
    related: [
      { label: "Case manager", value: "Aisha Roberts" },
      { label: "Guardian", value: "Elena Rivera" },
      { label: "Plan status", value: "Active IEP · annual review due May 14" },
    ],
    messages: [
      { from: "Elena Rivera", when: "8:42 am", preview: "Either the 12th or the 14th works for us; Marco can call in…" },
      { from: "Sarah Choi", when: "Yesterday", preview: "Latest running record attached — two levels above benchmark." },
    ],
    meetings: [
      { title: "Annual review", when: "Thu, May 28 · 11:00 am", role: "Subject" },
      { title: "Team prep", when: "Wed, May 27 · 3:00 pm", role: "Subject" },
    ],
    documents: [
      { name: "alex-iep-2025.pdf", kind: "IEP", when: "Mar 3" },
      { name: "reading-inventory-may.pdf", kind: "Assessment", when: "May 19" },
    ],
  },
  {
    id: "elena-rivera",
    initials: "ER",
    name: "Elena Rivera",
    role: "Family",
    org: "Parent · Alex Rivera",
    pronouns: "she/her",
    email: "elena.rivera@gmail.com",
    phone: "(206) 555-0142",
    about:
      "Alex's parent and primary contact. Prefers email; available for calls after 4pm. Spanish-language interpreter requested for meetings.",
    related: [
      { label: "Student", value: "Alex Rivera" },
      { label: "Co-guardian", value: "Marco Rivera" },
      { label: "Consents", value: "2 on file · 1 pending signature" },
    ],
    messages: [
      { from: "Elena Rivera", when: "8:42 am", preview: "Could we include the speech therapist this time?" },
    ],
    meetings: [
      { title: "Annual review", when: "Thu, May 28 · 11:00 am", role: "Required participant" },
    ],
    documents: [
      { name: "consent-reeval-alex.pdf", kind: "Consent", when: "May 2" },
    ],
  },
  {
    id: "sarah-choi",
    initials: "SC",
    name: "Sarah Choi",
    role: "Teacher",
    org: "General education · Grade 4",
    pronouns: "she/her",
    email: "sarah.choi@district.k12",
    phone: "(206) 555-0173",
    about:
      "Alex and Maria's classroom teacher. Tracks the reading running record and reports on accommodation use in the general-education setting.",
    related: [
      { label: "Students", value: "Alex Rivera · Maria Santos" },
      { label: "Building", value: "Lincoln Elementary" },
    ],
    messages: [
      { from: "Sarah Choi", when: "Yesterday", preview: "Attaching the latest running record for Maria." },
    ],
    meetings: [
      { title: "Annual review", when: "Thu, May 28 · 11:00 am", role: "Gen-ed teacher" },
    ],
    documents: [
      { name: "maria-running-record-may.pdf", kind: "Assessment", when: "May 27" },
    ],
  },
  {
    id: "priya-chen",
    initials: "PC",
    name: "Dr. Priya Chen",
    role: "Evaluator",
    org: "School psychologist · District assessment team",
    pronouns: "she/her",
    email: "priya.chen@district.k12",
    phone: "(206) 555-0119",
    about:
      "Leads psychoeducational evaluations and re-evaluation timelines. Holds the eligibility determination for students in the assessment pipeline.",
    related: [
      { label: "Open evaluations", value: "Noah Carter · Jordan Pike" },
      { label: "Team", value: "District assessment" },
    ],
    messages: [
      { from: "Dr. Priya Chen", when: "Mon", preview: "Eligibility paperwork for Noah is ready for review." },
    ],
    meetings: [
      { title: "Eligibility review", when: "Tue, May 26 · 10:30 am", role: "Evaluator" },
    ],
    documents: [
      { name: "noah-eval-summary.pdf", kind: "Evaluation", when: "May 25" },
    ],
  },
  {
    id: "marcus-jensen",
    initials: "MJ",
    name: "Marcus Jensen",
    role: "Teacher",
    org: "Special education · Resource room",
    pronouns: "he/him",
    email: "marcus.jensen@district.k12",
    about:
      "SPED teacher delivering specialized instruction and behavior supports. Keeps the behavior log for Theo and co-teaches Jordan's math block.",
    related: [
      { label: "Students", value: "Theo Brooks · Jordan Pike" },
      { label: "Building", value: "Lincoln Elementary" },
    ],
    messages: [
      { from: "Marcus Jensen", when: "Fri", preview: "Reset-room visits dropped from 4× to 1× a week." },
    ],
    meetings: [
      { title: "FBA observation", when: "Thu, May 28 · 11:30 am", role: "SPED teacher" },
    ],
    documents: [
      { name: "theo-behavior-log-may.pdf", kind: "Behavior log", when: "May 22" },
    ],
  },
  {
    id: "rosa-delgado",
    initials: "RD",
    name: "Rosa Delgado",
    role: "Service provider",
    org: "Speech-language pathologist",
    pronouns: "she/her",
    email: "rosa.delgado@district.k12",
    about:
      "Provides speech-language services and logs session minutes. Sees Maria twice weekly; consulting on Alex's communication goals.",
    related: [
      { label: "Students", value: "Maria Santos · Alex Rivera" },
      { label: "Service", value: "Speech · 60 min / week" },
    ],
    messages: [
      { from: "Rosa Delgado", when: "Tue", preview: "Maria met her articulation target two sessions early." },
    ],
    meetings: [
      { title: "Speech session", when: "Tue, May 26 · 2:00 pm", role: "Provider" },
    ],
    documents: [
      { name: "maria-speech-minutes-may.pdf", kind: "Service log", when: "May 26" },
    ],
  },
  {
    id: "avery-singh",
    initials: "AS",
    name: "Avery Singh",
    role: "Administrator",
    org: "Director of Special Education",
    pronouns: "they/them",
    email: "avery.singh@district.k12",
    phone: "(206) 555-0100",
    about:
      "Oversees compliance and due-process timelines across the district. The LEA representative who signs off on placement decisions.",
    related: [
      { label: "Oversight", value: "District compliance dashboard" },
      { label: "Buildings", value: "Lincoln · Roosevelt · Garfield" },
    ],
    messages: [
      { from: "Avery Singh", when: "Mon", preview: "Three students approaching the re-evaluation window." },
    ],
    meetings: [
      { title: "Compliance review", when: "Fri, May 29 · 9:00 am", role: "LEA representative" },
    ],
    documents: [
      { name: "compliance-summary-q2.pdf", kind: "Report", when: "May 20" },
    ],
  },
  {
    id: "noah-carter",
    initials: "NC",
    name: "Noah Carter",
    role: "Student",
    org: "Grade 3 · Lincoln Elementary",
    pronouns: "he/him",
    email: "noah.carter@student.k12",
    about:
      "In the evaluation pipeline; eligibility review scheduled. Strong verbal reasoning with emerging written-output supports under consideration.",
    related: [
      { label: "Case manager", value: "Aisha Roberts" },
      { label: "Evaluator", value: "Dr. Priya Chen" },
      { label: "Plan status", value: "Evaluation · eligibility review May 26" },
    ],
    messages: [
      { from: "Dr. Priya Chen", when: "Mon", preview: "Eligibility paperwork for Noah is ready for review." },
    ],
    meetings: [
      { title: "Eligibility review", when: "Tue, May 26 · 10:30 am", role: "Subject" },
    ],
    documents: [
      { name: "noah-eval-summary.pdf", kind: "Evaluation", when: "May 25" },
    ],
  },
];

// Role is shown as a calm secondary chip, not a colored dot — the editorial
// palette reserves the four status tones for state, not taxonomy, so coloring
// people by role would overload them. The order here drives the filter chips.
export const personRoles: PersonRole[] = [
  "Student",
  "Family",
  "Teacher",
  "Evaluator",
  "Service provider",
  "Administrator",
];

// Detail-pane tabs.
export const personTabs = ["Overview", "Contact", "Documents", "Messages"] as const;
export type PersonTab = (typeof personTabs)[number];

export function getPerson(id: string | undefined): Person {
  return people.find((p) => p.id === id) ?? people[0];
}

// Alphabetical groups (by name) for the list, like the Outlook People rail.
export function groupedPeople(): { letter: string; people: Person[] }[] {
  const sorted = [...people].sort((a, b) => a.name.localeCompare(b.name));
  const groups: { letter: string; people: Person[] }[] = [];
  for (const p of sorted) {
    const letter = p.name[0].toUpperCase();
    const last = groups[groups.length - 1];
    if (last && last.letter === letter) last.people.push(p);
    else groups.push({ letter, people: [p] });
  }
  return groups;
}
