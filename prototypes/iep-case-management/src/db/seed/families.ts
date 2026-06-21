/**
 * Build family relationships for every student in the roster.
 *
 * Most students have one or two biological parents. The named scenarios
 * carry specific family shapes — foster placement, surrogate appointment,
 * divorced household, refused-consent, aged-in adult. We model these as
 * separate FamilySeed rows so the legal-party graph edges (ADR-0007)
 * carry the right party_type qualifier and temporal validity.
 */

import type {
  FamilySeed,
  GuardianSeed,
  ScenarioTag,
  StudentSeed,
} from "./types";
import { daysAgo, id, monthsAgo, yearsAgo } from "./types";
import { staffByKey } from "./district";

// ── Surname pools mirror the student roster's distribution ─────────────

const PARENT_FIRST_NAMES_F = [
  "María",
  "Guadalupe",
  "Rosa",
  "Patricia",
  "Diana",
  "Carmen",
  "Yolanda",
  "Marisol",
  "Latoya",
  "Jasmine",
  "Tamika",
  "Shanice",
  "Crystal",
  "Tasha",
  "Ebony",
  "Brenda",
  "Sarah",
  "Jennifer",
  "Megan",
  "Heather",
  "Ashley",
  "Amanda",
  "Stephanie",
  "Rachel",
  "Priya",
  "Anjali",
  "Linh",
  "Mai",
  "Hanh",
  "Jung-Eun",
];

const PARENT_FIRST_NAMES_M = [
  "José",
  "Luis",
  "Miguel",
  "Carlos",
  "Roberto",
  "Eduardo",
  "Francisco",
  "Hugo",
  "Marcus",
  "DeAndre",
  "Terrence",
  "Reggie",
  "Anthony",
  "Jerome",
  "Trevor",
  "Kareem",
  "David",
  "Michael",
  "John",
  "Brandon",
  "Eric",
  "Kevin",
  "Steven",
  "Brian",
  "Raj",
  "Pradeep",
  "Tuấn",
  "Khoa",
  "Min-Jun",
];

function pickFrom<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

/** Use the student's last name when plausible (Texas norm); fall back. */
function lastNameOf(student: StudentSeed): string {
  const parts = student.legalName.split(" ");
  return parts[parts.length - 1] || "Smith";
}

function languageForGuardian(student: StudentSeed): GuardianSeed["preferredLanguage"] {
  return student.primaryLanguage;
}

function phoneFor(i: number): string {
  const area = ["512", "210", "713"][i % 3];
  const last4 = String(2000 + (i * 37) % 7000).padStart(4, "0");
  return `${area}-555-${last4.slice(0, 4)}`;
}

function emailFor(name: string, language: GuardianSeed["preferredLanguage"]): string | null {
  // Roughly 1 in 6 families have no email on file. The Sofía Reyes household
  // (Spanish-mandatory) keeps a real email so notice routing isn't blocked.
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]+/g, ".");
  return `${slug}@${language === "es" ? "correo" : "mail"}.example`;
}

function biologicalParents(student: StudentSeed, index: number): GuardianSeed[] {
  const last = lastNameOf(student);
  const fName = pickFrom(PARENT_FIRST_NAMES_F, index);
  const mName = pickFrom(PARENT_FIRST_NAMES_M, index + 7);
  const lang = languageForGuardian(student);
  const mother: GuardianSeed = {
    id: id(),
    displayName: `${fName} ${last}`,
    email: emailFor(`${fName} ${last}`, lang),
    phone: phoneFor(index * 2),
    preferredLanguage: lang,
    partyType: "biological_parent",
  };
  const father: GuardianSeed = {
    id: id(),
    displayName: `${mName} ${last}`,
    email: emailFor(`${mName} ${last}`, lang),
    phone: phoneFor(index * 2 + 1),
    preferredLanguage: lang,
    partyType: "biological_parent",
  };
  return [mother, father];
}

/** Foster placements use a kinship-care surname distinct from the child. */
function fosterParent(index: number, lang: GuardianSeed["preferredLanguage"]): GuardianSeed {
  const fosterSurnames = ["Whitmore", "Caldwell", "Beauchamp", "Holloway-Reyes"];
  const surname = fosterSurnames[index % fosterSurnames.length];
  const first = pickFrom(PARENT_FIRST_NAMES_F, index + 13);
  return {
    id: id(),
    displayName: `${first} ${surname}`,
    email: emailFor(`${first} ${surname}`, lang),
    phone: phoneFor(index + 99),
    preferredLanguage: lang,
    partyType: "foster_parent",
  };
}

/** Build the full family graph for a roster. */
export function buildFamilies(roster: StudentSeed[]): FamilySeed[] {
  const families: FamilySeed[] = [];
  roster.forEach((student, i) => {
    const familyShape = familyShapeFor(student.scenario);
    const lang = languageForGuardian(student);

    if (familyShape === "aged_in_adult") {
      // The 18-year-old becomes their own legal party. Bio mother retains
      // right to notification per ADR-0007 but is no longer a consenting
      // party as of last month.
      const selfGuardian: GuardianSeed = {
        id: id(),
        displayName: student.legalName,
        email: emailFor(student.legalName, lang),
        phone: phoneFor(i),
        preferredLanguage: lang,
        partyType: "self_adult_student",
      };
      families.push({
        studentId: student.id,
        guardian: selfGuardian,
        legalPartySince: monthsAgo(1),
        notes: "Aged-in: student turned 18 last month and assumed rights under IDEA.",
      });
      // Bio mother — edge ended at the same moment the self-edge began.
      const [bioMother] = biologicalParents(student, i);
      families.push({
        studentId: student.id,
        guardian: bioMother,
        legalPartySince: yearsAgo(18),
        legalPartyEndedAt: monthsAgo(1),
        notes:
          "Biological parent — legal-party rights transferred to student on 18th birthday; retains notification right per ADR-0007.",
      });
      return;
    }

    if (familyShape === "surrogate") {
      // Bio parents are not locatable. Surrogate advocate appointed (pending
      // criteria-checklist completion in the seed). The original parent edge
      // is recorded with a metadata note so the admin can see the chain.
      const surrogate = staffByKey("surrogate_advocate_jensen");
      const surrogateGuardian: GuardianSeed = {
        id: surrogate.id,
        displayName: surrogate.displayName,
        email: surrogate.email,
        phone: surrogate.phone ?? null,
        preferredLanguage: "en",
        partyType: "surrogate_parent",
      };
      families.push({
        studentId: student.id,
        guardian: surrogateGuardian,
        legalPartySince: daysAgo(3),
        notes:
          "Surrogate appointment pending: criteria checklist (no LEA employee / no conflict / knowledge & skills) under review by §504/Surrogate Coordinator. Trigger: parent_not_locatable.",
      });
      return;
    }

    if (familyShape === "foster_split") {
      // Foster mom + bio mom both present. Bio mom holds rights but the
      // foster placement has the day-to-day signing authority. Demo: bio
      // refuses, foster consents → conflict surfaces.
      const [bioMother] = biologicalParents(student, i);
      const foster = fosterParent(i, lang);
      families.push({
        studentId: student.id,
        guardian: bioMother,
        legalPartySince: yearsAgo(Math.max(0, student.dob.getFullYear() - new Date().getFullYear() + 14)),
        notes:
          "Biological parent — retains rights; foster placement adds a second legal party. Recent consent disagreement filed by case manager Carter on Nov 4.",
      });
      families.push({
        studentId: student.id,
        guardian: foster,
        legalPartySince: monthsAgo(7),
        notes:
          "Foster parent — appointed via CPS placement letter on file (kinship care, paternal aunt).",
      });
      return;
    }

    if (familyShape === "divorced") {
      // Two biological parents, both with rights, separate households.
      const [mother, father] = biologicalParents(student, i);
      families.push({
        studentId: student.id,
        guardian: mother,
        legalPartySince: yearsAgo(11),
        notes: "Biological parent — primary residence (Walsh-Estrada household).",
      });
      families.push({
        studentId: student.id,
        guardian: { ...father, displayName: `${father.displayName.split(" ")[0]} Estrada` },
        legalPartySince: yearsAgo(11),
        legalPartyEndedAt: undefined,
        notes:
          "Biological parent — separated household since Aug 2024. Both parents retain rights; preferred communication = both copied on all PWNs.",
      });
      return;
    }

    if (familyShape === "spanish_mandatory") {
      // Single-parent Spanish-speaking household. Email on file but preferred
      // language is Spanish — translation routing should fire.
      const [mother] = biologicalParents(student, i);
      families.push({
        studentId: student.id,
        guardian: { ...mother, preferredLanguage: "es" },
        legalPartySince: yearsAgo(10),
        notes: "Spanish-mandatory routing required (OBL-021).",
      });
      return;
    }

    if (familyShape === "no_email") {
      // Family relies on paper. We strip the email so notice routing has to
      // pick the paper channel.
      const [mother] = biologicalParents(student, i);
      families.push({
        studentId: student.id,
        guardian: { ...mother, email: null },
        legalPartySince: yearsAgo(Math.max(0, student.dob.getFullYear() - new Date().getFullYear() + 8)),
        notes: "No email on file — paper-channel preferred per OBL-021/OBL-053.",
      });
      return;
    }

    // Default: 1-2 biological parents based on a deterministic split.
    const parents = biologicalParents(student, i);
    const includeFather = (i + student.gradeLevel.charCodeAt(0)) % 3 !== 0;
    families.push({
      studentId: student.id,
      guardian: parents[0],
      legalPartySince: yearsAgo(Math.max(0, student.dob.getFullYear() - new Date().getFullYear() + (i % 5) + 6)),
    });
    if (includeFather) {
      families.push({
        studentId: student.id,
        guardian: parents[1],
        legalPartySince: yearsAgo(Math.max(0, student.dob.getFullYear() - new Date().getFullYear() + (i % 5) + 6)),
      });
    }
  });

  return families;
}

type FamilyShape =
  | "default"
  | "aged_in_adult"
  | "surrogate"
  | "foster_split"
  | "divorced"
  | "spanish_mandatory"
  | "no_email";

function familyShapeFor(scenario: ScenarioTag): FamilyShape {
  switch (scenario) {
    case "aged_in_adult_student":
      return "aged_in_adult";
    case "surrogate_pending":
      return "surrogate";
    case "foster_split_consent":
      return "foster_split";
    case "divorced_parents_both_legal":
      return "divorced";
    case "spanish_mandatory_no_translation":
      return "spanish_mandatory";
    case "failed_ard_scheduling":
      // Riley's family is hard to reach — model as no email on file.
      return "no_email";
    default:
      return "default";
  }
}
