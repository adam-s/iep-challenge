import type { Party } from "./types.js";

export const SEED_PARTIES: readonly Party[] = [
  
  {
    id: "casey-liu",
    displayName: "Casey Liu",
    kind: "case_manager",
    role: "Case Manager",
    initials: "CL",
    personaCapable: true,
  },
  {
    id: "pat-rivera",
    displayName: "Pat Rivera",
    kind: "family",
    role: "Parent",
    initials: "PR",
    personaCapable: true,
  },
  {
    id: "priya-chen",
    displayName: "Dr. Priya Chen",
    kind: "evaluator",
    role: "Evaluator · School Psych",
    initials: "PC",
    personaCapable: true,
  },
  {
    id: "sam-davies",
    displayName: "Sam Davies",
    kind: "special_ed_teacher",
    role: "Special Education Teacher",
    initials: "SD",
    personaCapable: true,
  },
  {
    id: "avery-singh",
    displayName: "Avery Singh",
    kind: "administrator",
    role: "Administrator",
    initials: "AS",
    personaCapable: true,
  },

  {
    // Diego Vásquez's guardian — a second switchable parent persona so
    // the full IEP journey can be demo-walked end-to-end (intake →
    // signatures) without re-broadening Pat to a child that isn't hers.
    id: "party-rosa",
    displayName: "Rosa Vásquez",
    kind: "family",
    role: "Parent",
    initials: "RV",
    personaCapable: true,
  },
  // Guardians for Yusuf / Aiyana so their seeded parent↔staff threads
  // name a party who can actually read them (mirrors federal.yml).
  // Soo-jin is Ji-min's parent of record but has no GUARDIAN_OF edge
  // yet — that gap is the add-a-guardian flow's premise.
  {
    id: "party-layla",
    displayName: "Layla Karim",
    kind: "family",
    role: "Parent",
    initials: "LK",
    personaCapable: true,
  },
  {
    id: "party-doreen",
    displayName: "Doreen Begay",
    kind: "family",
    role: "Parent",
    initials: "DB",
    personaCapable: true,
  },
  {
    id: "party-soojin",
    displayName: "Soo-jin Park",
    kind: "family",
    role: "Parent",
    initials: "SP",
    personaCapable: false,
  },
  {
    id: "party-jasmine",
    displayName: "Jasmine Bailey",
    kind: "student",
    role: "Student",
    initials: "JB",
    personaCapable: false,
  },
  {
    id: "party-jennifer",
    displayName: "Jennifer Bailey",
    kind: "family",
    role: "Mother",
    initials: "JB",
    personaCapable: false,
  },
  {
    id: "party-marisol",
    displayName: "Marisol Gutierrez-Stone",
    kind: "case_manager",
    role: "Case Manager · SPED",
    initials: "MG",
    personaCapable: false,
  },
  {
    id: "party-tasha",
    displayName: "Tasha Holloway",
    kind: "administrator",
    role: "Director of Special Education",
    initials: "TH",
    personaCapable: false,
  },
  {
    id: "party-adriana",
    displayName: "Adriana Pellegrini",
    kind: "administrator",
    role: "School District Contact",
    initials: "AP",
    personaCapable: false,
  },

  
  
  {
    id: "party-system",
    displayName: "System",
    kind: "system",
    role: "Automated",
    initials: "SYS",
    personaCapable: false,
  },
];
