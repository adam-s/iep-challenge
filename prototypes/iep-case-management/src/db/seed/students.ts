/**
 * Cedar Falls ISD student roster — 120 students.
 *
 * The first ~25 are NAMED scenario students. Each one carries a specific
 * story that exercises a particular IEP issue (deadline, family friction,
 * implementation drift, discipline). The remaining ~95 are healthy-path
 * filler so the named scenarios stand out in queues and indicators rather
 * than getting buried in red.
 *
 * Real-world demographic distribution for a Texas suburban district —
 * approximately 52% Hispanic surnames, 12% Black, 30% white, 6% Asian.
 * Names selected from broad census frequency lists; nothing identifies
 * any real student.
 */

import type { ScenarioTag, StudentSeed } from "./types";
import { stableId, yearsAgo } from "./types";

/**
 * One row per named scenario student. Order doesn't matter — the seed
 * scenario tag drives which IEP / PWN / discipline state gets built later.
 */
export const NAMED_STUDENTS: StudentSeed[] = [
  // ── DEADLINE / CLOCK FAILURES ────────────────────────────────────────
  {
    id: stableId("students", "Maya Hernández"),
    legalName: "Maya Hernández",
    preferredName: "Maya",
    dob: yearsAgo(13),
    gradeLevel: "8",
    homeSchool: "northbrook_ms",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "en",
    scenario: "annual_ard_overdue_long",
    caseManagerKey: "cm_brooks",
  },
  {
    id: stableId("students", "Aiden Trần"),
    legalName: "Aiden Trần",
    preferredName: "Aiden",
    dob: yearsAgo(9),
    gradeLevel: "3",
    homeSchool: "maple_grove_es",
    eligibility: "child_find_in_progress",
    primaryDisability: null,
    primaryLanguage: "en",
    scenario: "fiie_clock_red",
    caseManagerKey: "cm_alvarez",
    suspectedDisabilityFlag: true,
  },
  {
    id: stableId("students", "Riley Martinez"),
    legalName: "Riley Martinez",
    preferredName: "Riley",
    dob: yearsAgo(11),
    gradeLevel: "5",
    homeSchool: "maple_grove_es",
    eligibility: "idea",
    primaryDisability: "other_health_impairment",
    primaryLanguage: "en",
    scenario: "failed_ard_scheduling",
    caseManagerKey: "cm_alvarez",
  },
  {
    id: stableId("students", "Camille Foster"),
    legalName: "Camille Foster",
    preferredName: "Cami",
    dob: yearsAgo(8),
    gradeLevel: "3",
    homeSchool: "pinecrest_es",
    eligibility: "child_find_in_progress",
    primaryDisability: null,
    primaryLanguage: "en",
    scenario: "fiie_clock_amber",
    caseManagerKey: "cm_holloway",
    suspectedDisabilityFlag: true,
  },
  {
    id: stableId("students", "Marcus Adebayo"),
    legalName: "Marcus Adebayo",
    preferredName: "Marcus",
    dob: yearsAgo(12),
    gradeLevel: "6",
    homeSchool: "westfield_ms",
    eligibility: "child_find_in_progress",
    primaryDisability: null,
    primaryLanguage: "en",
    scenario: "fiie_clock_warning",
    caseManagerKey: "cm_nguyen",
    suspectedDisabilityFlag: true,
  },
  {
    id: stableId("students", "Lila Anderson"),
    legalName: "Lila Anderson",
    preferredName: "Lila",
    dob: yearsAgo(10),
    gradeLevel: "4",
    homeSchool: "pinecrest_es",
    eligibility: "child_find_in_progress",
    primaryDisability: null,
    primaryLanguage: "en",
    scenario: "fiie_clock_info",
    caseManagerKey: "cm_holloway",
    suspectedDisabilityFlag: true,
  },
  {
    id: stableId("students", "Jamir Booker"),
    legalName: "Jamir Booker",
    preferredName: "Jamir",
    dob: yearsAgo(11),
    gradeLevel: "5",
    homeSchool: "maple_grove_es",
    eligibility: "idea",
    primaryDisability: "autism",
    primaryLanguage: "en",
    scenario: "triennial_due_soon",
    caseManagerKey: "cm_alvarez",
  },
  {
    id: stableId("students", "Hailey Brennan"),
    legalName: "Hailey Brennan",
    preferredName: "Hailey",
    dob: yearsAgo(7),
    gradeLevel: "2",
    homeSchool: "maple_grove_es",
    eligibility: "idea",
    primaryDisability: "speech_or_language_impairment",
    primaryLanguage: "en",
    scenario: "annual_ard_overdue_recent",
    caseManagerKey: "cm_alvarez",
  },
  {
    id: stableId("students", "Devontae Carter"),
    legalName: "Devontae Carter",
    preferredName: "Dev",
    dob: yearsAgo(15),
    gradeLevel: "10",
    homeSchool: "cedar_falls_hs",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "en",
    scenario: "pwn_drafted_undelivered",
    caseManagerKey: "cm_carter",
  },
  {
    id: stableId("students", "Aisha Patel"),
    legalName: "Aisha Patel",
    preferredName: "Aisha",
    dob: yearsAgo(13),
    gradeLevel: "8",
    homeSchool: "northbrook_ms",
    eligibility: "idea",
    primaryDisability: "other_health_impairment",
    primaryLanguage: "en",
    scenario: "consent_no_response",
    caseManagerKey: "cm_brooks",
  },
  // ── FAMILY-SIDE FRICTION ─────────────────────────────────────────────
  {
    id: stableId("students", "Sofía Reyes Mendoza"),
    legalName: "Sofía Reyes Mendoza",
    preferredName: "Sofía",
    dob: yearsAgo(10),
    gradeLevel: "4",
    homeSchool: "pinecrest_es",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "es",
    scenario: "spanish_mandatory_no_translation",
    caseManagerKey: "cm_holloway",
  },
  {
    id: stableId("students", "Jamal Whitfield"),
    legalName: "Jamal Whitfield",
    preferredName: "Jamal",
    dob: yearsAgo(14),
    gradeLevel: "9",
    homeSchool: "cedar_falls_hs",
    eligibility: "idea",
    primaryDisability: "emotional_disturbance",
    primaryLanguage: "en",
    scenario: "foster_split_consent",
    caseManagerKey: "cm_carter",
  },
  {
    id: stableId("students", "DeShawn Williams"),
    legalName: "DeShawn Williams",
    preferredName: "DeShawn",
    dob: yearsAgo(9),
    gradeLevel: "3",
    homeSchool: "maple_grove_es",
    eligibility: "child_find_in_progress",
    primaryDisability: null,
    primaryLanguage: "en",
    scenario: "consent_refused_cessation",
    caseManagerKey: "cm_alvarez",
    suspectedDisabilityFlag: true,
  },
  {
    id: stableId("students", "Aaliyah Thompson"),
    legalName: "Aaliyah Thompson",
    preferredName: "Aaliyah",
    dob: yearsAgo(18),
    gradeLevel: "12",
    homeSchool: "cedar_falls_hs",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "en",
    scenario: "aged_in_adult_student",
    caseManagerKey: "cm_singleton",
  },
  {
    id: stableId("students", "Eli Park"),
    legalName: "Eli Park",
    preferredName: "Eli",
    dob: yearsAgo(12),
    gradeLevel: "7",
    homeSchool: "northbrook_ms",
    eligibility: "idea",
    primaryDisability: "autism",
    primaryLanguage: "en",
    scenario: "surrogate_pending",
    caseManagerKey: "cm_brooks",
  },
  {
    id: stableId("students", "Brianna Walsh"),
    legalName: "Brianna Walsh",
    preferredName: "Bri",
    dob: yearsAgo(11),
    gradeLevel: "6",
    homeSchool: "westfield_ms",
    eligibility: "idea",
    primaryDisability: "other_health_impairment",
    primaryLanguage: "en",
    scenario: "divorced_parents_both_legal",
    caseManagerKey: "cm_nguyen",
  },
  // ── IMPLEMENTATION DRIFT ─────────────────────────────────────────────
  {
    id: stableId("students", "Liam Carter"),
    legalName: "Liam Carter",
    preferredName: "Liam",
    dob: yearsAgo(12),
    gradeLevel: "7",
    homeSchool: "northbrook_ms",
    eligibility: "idea",
    primaryDisability: "autism",
    primaryLanguage: "en",
    scenario: "high_support_count",
    caseManagerKey: "cm_brooks",
  },
  {
    id: stableId("students", "Kayla Robinson"),
    legalName: "Kayla Robinson",
    preferredName: "Kayla",
    dob: yearsAgo(8),
    gradeLevel: "3",
    homeSchool: "maple_grove_es",
    eligibility: "idea",
    primaryDisability: "speech_or_language_impairment",
    primaryLanguage: "en",
    scenario: "services_under_delivered",
    caseManagerKey: "cm_alvarez",
  },
  {
    id: stableId("students", "Noah Pham"),
    legalName: "Noah Pham",
    preferredName: "Noah",
    dob: yearsAgo(10),
    gradeLevel: "4",
    homeSchool: "pinecrest_es",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "vi",
    scenario: "stale_goal_data",
    caseManagerKey: "cm_holloway",
  },
  {
    id: stableId("students", "Zoey Khouri"),
    legalName: "Zoey Khouri",
    preferredName: "Zoey",
    dob: yearsAgo(12),
    gradeLevel: "7",
    homeSchool: "northbrook_ms",
    eligibility: "idea",
    primaryDisability: "specific_learning_disability",
    primaryLanguage: "en",
    scenario: "implementer_no_acknowledge",
    caseManagerKey: "cm_brooks",
  },
  // ── DISCIPLINE ───────────────────────────────────────────────────────
  {
    id: stableId("students", "Marcus Johnson"),
    legalName: "Marcus Johnson",
    preferredName: "Marcus J.",
    dob: yearsAgo(15),
    gradeLevel: "10",
    homeSchool: "cedar_falls_hs",
    eligibility: "idea",
    primaryDisability: "emotional_disturbance",
    primaryLanguage: "en",
    scenario: "removal_approaching",
    caseManagerKey: "cm_singleton",
  },
  {
    id: stableId("students", "Tyler Brooks"),
    legalName: "Tyler Brooks",
    preferredName: "Tyler",
    dob: yearsAgo(14),
    gradeLevel: "9",
    homeSchool: "cedar_falls_hs",
    eligibility: "idea",
    primaryDisability: "emotional_disturbance",
    primaryLanguage: "en",
    scenario: "removal_threshold_breach",
    caseManagerKey: "cm_carter",
  },
  {
    id: stableId("students", "Devon Reed"),
    legalName: "Devon Reed",
    preferredName: "Devon",
    dob: yearsAgo(16),
    gradeLevel: "11",
    homeSchool: "bridgewater_alt_hs",
    eligibility: "idea",
    primaryDisability: "emotional_disturbance",
    primaryLanguage: "en",
    scenario: "iaes_drug_offense",
    caseManagerKey: "cm_morales",
  },
  {
    id: stableId("students", "Jordan Hayes"),
    legalName: "Jordan Hayes",
    preferredName: "Jordan",
    dob: yearsAgo(12),
    gradeLevel: "7",
    homeSchool: "westfield_ms",
    eligibility: "idea",
    primaryDisability: "autism",
    primaryLanguage: "en",
    scenario: "restraint_notice_overdue",
    caseManagerKey: "cm_nguyen",
  },
  {
    id: stableId("students", "Antonio Vasquez"),
    legalName: "Antonio Vasquez",
    preferredName: "Tony",
    dob: yearsAgo(17),
    gradeLevel: "12",
    homeSchool: "bridgewater_alt_hs",
    eligibility: "idea",
    primaryDisability: "emotional_disturbance",
    primaryLanguage: "es",
    scenario: "mdr_no_manifestation_expelled",
    caseManagerKey: "cm_morales",
  },
];

// ── HEALTHY-PATH FILLER ────────────────────────────────────────────────

/**
 * Filler students fill out the roster so named scenarios stand out. We
 * randomize names from a Texas-representative pool and assign a mix of
 * eligibilities heavy on the happy paths.
 */
const FIRST_NAMES = [
  // Hispanic
  "Mateo", "Santiago", "Diego", "Sebastián", "Tomás", "Andrés", "Lucas", "Javier",
  "Isabella", "Sofía", "Camila", "Valentina", "Mariana", "Lucía", "Ximena", "Daniela",
  "Emilia", "Renata", "Sara", "Antonella", "Romina", "Paloma",
  "Carlos", "Manuel", "Pablo", "Joaquín", "Emiliano", "Cristian",
  // Black / African
  "Amari", "Jaylen", "DeMarcus", "Malik", "Khalil", "Andre", "Jamal", "Davian",
  "Aaliyah", "Zaria", "Imani", "Nia", "Aniyah", "Sade", "Kenya", "Janelle",
  "Kwame", "Femi", "Adaeze", "Chika",
  // White / European
  "Ethan", "Mason", "Logan", "Caleb", "Connor", "Hunter", "Wyatt", "Brooks",
  "Charlotte", "Madison", "Avery", "Emma", "Olivia", "Riley", "Quinn", "Harper",
  "Liam", "Owen", "Henry", "Grayson",
  // Asian
  "Aarav", "Rohan", "Priya", "Ananya", "Min-Joon", "Soo-Yeon", "Hiro", "Linh",
  "Khang", "Bao", "Tuấn", "Mai", "Nguyên",
];
const LAST_NAMES = [
  "García", "Hernández", "Martínez", "González", "López", "Rodríguez", "Pérez", "Sánchez",
  "Ramírez", "Torres", "Flores", "Rivera", "Gómez", "Cruz", "Vasquez", "Castillo",
  "Ortiz", "Ramos", "Morales", "Reyes", "Mendoza", "Aguilar", "Salazar", "Vargas",
  "Washington", "Jackson", "Robinson", "Banks", "Carter", "Brooks", "Powell", "Booker",
  "Smith", "Johnson", "Williams", "Brown", "Davis", "Wilson", "Anderson", "Thompson",
  "White", "Walker", "Hall", "Young", "King", "Wright", "Scott", "Green",
  "Patel", "Nguyen", "Pham", "Tran", "Lee", "Kim", "Park", "Chen", "Wang", "Singh",
];

const SCENARIO_MIX_FOR_FILLER: ScenarioTag[] = [
  // Most students are healthy. A few are 504-only. A handful are
  // child-find in progress without the drama of the named clock scenarios.
  ...Array<ScenarioTag>(70).fill("healthy_current"),
  ...Array<ScenarioTag>(12).fill("section_504_only"),
  ...Array<ScenarioTag>(8).fill("child_find_in_progress"),
  ...Array<ScenarioTag>(3).fill("graduating_senior"),
  ...Array<ScenarioTag>(2).fill("kindergarten_initial"),
];

const FILLER_DISABILITIES: Array<StudentSeed["primaryDisability"]> = [
  // Distribution roughly matches TX SPED enrollment: LD heavy, SI second.
  ...Array(14).fill("specific_learning_disability"),
  ...Array(8).fill("speech_or_language_impairment"),
  ...Array(5).fill("other_health_impairment"),
  ...Array(5).fill("autism"),
  ...Array(2).fill("emotional_disturbance"),
  ...Array(2).fill("intellectual_disability"),
  ...Array(1).fill("developmental_delay"),
  ...Array(1).fill("multiple_disabilities"),
];

const FILLER_504_BASES: Array<StudentSeed["primaryDisability"]> = [
  "504_adhd",
  "504_anxiety",
  "504_chronic_medical",
];

function pickFiller<T>(rng: () => number, pool: readonly T[]): T {
  return pool[Math.floor(rng() * pool.length)];
}

/** Deterministic-ish RNG so seed runs produce stable scenario distribution. */
function makeRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const SCHOOL_BY_GRADE: Record<string, StudentSeed["homeSchool"][]> = {
  K: ["maple_grove_es", "pinecrest_es"],
  "1": ["maple_grove_es", "pinecrest_es"],
  "2": ["maple_grove_es", "pinecrest_es"],
  "3": ["maple_grove_es", "pinecrest_es"],
  "4": ["maple_grove_es", "pinecrest_es"],
  "5": ["maple_grove_es", "pinecrest_es"],
  "6": ["northbrook_ms", "westfield_ms"],
  "7": ["northbrook_ms", "westfield_ms"],
  "8": ["northbrook_ms", "westfield_ms"],
  "9": ["cedar_falls_hs"],
  "10": ["cedar_falls_hs"],
  "11": ["cedar_falls_hs"],
  "12": ["cedar_falls_hs"],
};

const GRADE_TO_AGE: Record<string, number> = {
  K: 5,
  "1": 6,
  "2": 7,
  "3": 8,
  "4": 9,
  "5": 10,
  "6": 11,
  "7": 12,
  "8": 13,
  "9": 14,
  "10": 15,
  "11": 16,
  "12": 17,
};

function caseManagerForFiller(school: StudentSeed["homeSchool"]): string {
  switch (school) {
    case "maple_grove_es":
      return "cm_alvarez";
    case "pinecrest_es":
      return "cm_holloway";
    case "northbrook_ms":
      return "cm_brooks";
    case "westfield_ms":
      return "cm_nguyen";
    case "cedar_falls_hs":
      // Carter and Singleton split the HS load.
      return Math.random() < 0.5 ? "cm_carter" : "cm_singleton";
    case "bridgewater_alt_hs":
      return "cm_morales";
  }
}

/**
 * Build 95 filler students. Total = 25 named + 95 filler = 120.
 */
export function buildFillerStudents(): StudentSeed[] {
  const rng = makeRng(2026_05_11);
  const filler: StudentSeed[] = [];
  const usedNames = new Set(NAMED_STUDENTS.map((s) => s.legalName));
  let scenarioIdx = 0;

  for (let i = 0; i < 95; i++) {
    let legalName = "";
    for (let attempt = 0; attempt < 25 && (!legalName || usedNames.has(legalName)); attempt++) {
      const first = pickFiller(rng, FIRST_NAMES);
      const last = pickFiller(rng, LAST_NAMES);
      legalName = `${first} ${last}`;
    }
    usedNames.add(legalName);
    const preferredName = legalName.split(" ")[0];

    // Grade distribution: tilt toward middle (most-populated grades in TX).
    const grades = ["K", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
    const gradeWeights = [1.5, 1.5, 1.7, 2, 2, 2, 2.5, 2.5, 2.5, 2.2, 2.2, 1.8, 1.5];
    const totalWeight = gradeWeights.reduce((a, b) => a + b, 0);
    let r = rng() * totalWeight;
    let gradeLevel = grades[0];
    for (let g = 0; g < grades.length; g++) {
      r -= gradeWeights[g];
      if (r <= 0) {
        gradeLevel = grades[g];
        break;
      }
    }

    const schools = SCHOOL_BY_GRADE[gradeLevel];
    const homeSchool = schools[Math.floor(rng() * schools.length)];
    const scenario = SCENARIO_MIX_FOR_FILLER[scenarioIdx % SCENARIO_MIX_FOR_FILLER.length];
    scenarioIdx++;

    let eligibility: StudentSeed["eligibility"];
    let primaryDisability: StudentSeed["primaryDisability"];
    if (scenario === "section_504_only") {
      eligibility = "section_504";
      primaryDisability = pickFiller(rng, FILLER_504_BASES);
    } else if (scenario === "child_find_in_progress") {
      eligibility = "child_find_in_progress";
      primaryDisability = null;
    } else {
      eligibility = "idea";
      primaryDisability = pickFiller(rng, FILLER_DISABILITIES);
    }

    // Language distribution roughly tracks TX LEP enrollment.
    const langRoll = rng();
    const primaryLanguage: StudentSeed["primaryLanguage"] =
      langRoll < 0.18 ? "es" : langRoll < 0.21 ? "vi" : "en";

    const age = GRADE_TO_AGE[gradeLevel];
    const dob = yearsAgo(age);

    filler.push({
      id: stableId("students", legalName),
      legalName,
      preferredName,
      dob,
      gradeLevel,
      homeSchool,
      eligibility,
      primaryDisability,
      primaryLanguage,
      scenario,
      caseManagerKey: caseManagerForFiller(homeSchool),
      suspectedDisabilityFlag: scenario === "child_find_in_progress",
    });
  }
  return filler;
}

/**
 * The final 120-student roster — named scenarios first, filler after.
 * Stable: `id` values are fresh per process, but order is deterministic.
 */
export function buildRoster(): StudentSeed[] {
  return [...NAMED_STUDENTS, ...buildFillerStudents()];
}
