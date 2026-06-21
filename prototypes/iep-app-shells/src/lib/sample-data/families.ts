export type FamilyContact = {
  id: string;
  shortName: string;
  relationship: "Parent" | "Guardian" | "Step-parent" | "Foster parent";
  preferredContact: "Email" | "Phone" | "Translator-mediated email";
  language: "English" | "Spanish" | "Vietnamese" | "Tagalog";
  consentOnFile: boolean;
  notes?: string;
};

export type Family = {
  id: string;
  displayName: string;
  contacts: FamilyContact[];
  studentIds: string[];
};

export const families: Family[] = [
  {
    id: "rivera",
    displayName: "Rivera family",
    studentIds: ["alex-r"],
    contacts: [
      {
        id: "rivera-elena",
        shortName: "Elena R.",
        relationship: "Parent",
        preferredContact: "Email",
        language: "English",
        consentOnFile: true,
        notes: "Prefers afternoon calls. Works mornings.",
      },
      {
        id: "rivera-marco",
        shortName: "Marco R.",
        relationship: "Parent",
        preferredContact: "Phone",
        language: "Spanish",
        consentOnFile: true,
      },
    ],
  },
  {
    id: "santos",
    displayName: "Santos family",
    studentIds: ["maria-s"],
    contacts: [
      {
        id: "santos-rosa",
        shortName: "Rosa S.",
        relationship: "Parent",
        preferredContact: "Translator-mediated email",
        language: "Spanish",
        consentOnFile: true,
      },
    ],
  },
  {
    id: "park",
    displayName: "Park household",
    studentIds: ["jordan-p"],
    contacts: [
      {
        id: "park-mei",
        shortName: "Mei P.",
        relationship: "Foster parent",
        preferredContact: "Email",
        language: "English",
        consentOnFile: false,
        notes: "Placement began Feb 2026 — consent forms outstanding.",
      },
    ],
  },
];

export function getFamily(id: string): Family | undefined {
  return families.find((f) => f.id === id);
}
