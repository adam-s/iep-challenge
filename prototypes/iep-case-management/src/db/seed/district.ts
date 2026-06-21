/**
 * Cedar Falls ISD — the fictional Texas suburban district behind the seed.
 *
 * 6 schools (2 elementary, 2 middle, 2 high), ~40 staff, and ~60 instructional
 * sections. Names and phone numbers use the 555 reserved prefix so nothing
 * resolves to a real person.
 */

import type {
  GuardianSeed,
  SchoolKey,
  StaffRoleSeed,
  StaffSeed,
} from "./types";
import { stableId, SCHOOL_META, SCHOOL_YEAR } from "./types";

/**
 * Full staff roster. Keys are stable identifiers used by other modules
 * (students.ts assigns case managers by key; ieps.ts assigns service
 * providers by key). Don't rename keys without ripple-fixing.
 */
export const STAFF_SEEDS: StaffSeed[] = [
  // ── District leadership ──────────────────────────────────────────────
  {
    key: "supt_washington",
    id: stableId("staff", "supt_washington"),
    displayName: "Dr. Tanya Washington",
    email: "twashington@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "district",
    phone: "512-555-0100",
  },
  {
    key: "sped_director_okafor",
    id: stableId("staff", "sped_director_okafor"),
    displayName: "Dr. Ifeoma Okafor",
    email: "iokafor@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "district",
    phone: "512-555-0101",
  },
  {
    key: "section_504_coord_huang",
    id: stableId("staff", "section_504_coord_huang"),
    displayName: "Lina Huang",
    email: "lhuang@cedarfalls-isd.example",
    role: "transition_designee",
    homeSchool: "district",
    phone: "512-555-0102",
  },
  {
    key: "ferpa_officer_navarro",
    id: stableId("staff", "ferpa_officer_navarro"),
    displayName: "Sergio Navarro",
    email: "snavarro@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "district",
    phone: "512-555-0103",
  },
  {
    key: "parent_liaison_velasquez",
    id: stableId("staff", "parent_liaison_velasquez"),
    displayName: "Maritza Velásquez",
    email: "mvelasquez@cedarfalls-isd.example",
    role: "interpreter",
    homeSchool: "district",
    preferredLanguage: "es",
    phone: "512-555-0142",
  },
  // ── Evaluators (LSSPs + diagnosticians) ──────────────────────────────
  {
    key: "lssp_kim",
    id: stableId("staff", "lssp_kim"),
    displayName: "Dr. Sunghee Kim",
    email: "skim@cedarfalls-isd.example",
    role: "evaluator",
    discipline: "lssp",
    homeSchool: "district",
    phone: "512-555-0110",
  },
  {
    key: "lssp_chavez",
    id: stableId("staff", "lssp_chavez"),
    displayName: "Dr. Rafael Chávez",
    email: "rchavez@cedarfalls-isd.example",
    role: "evaluator",
    discipline: "lssp",
    homeSchool: "district",
    preferredLanguage: "es",
    phone: "512-555-0111",
  },
  {
    key: "diagnostician_palmer",
    id: stableId("staff", "diagnostician_palmer"),
    displayName: "Beatrice Palmer",
    email: "bpalmer@cedarfalls-isd.example",
    role: "evaluator",
    discipline: "diagnostician",
    homeSchool: "district",
    phone: "512-555-0112",
  },
  // ── Building admins (one per school) ─────────────────────────────────
  {
    key: "principal_maple_grove_aguilar",
    id: stableId("staff", "principal_maple_grove_aguilar"),
    displayName: "Mr. Daniel Aguilar",
    email: "daguilar@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "maple_grove_es",
    phone: "512-555-0140",
  },
  {
    key: "principal_pinecrest_obrien",
    id: stableId("staff", "principal_pinecrest_obrien"),
    displayName: "Ms. Kathleen O'Brien",
    email: "kobrien@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "pinecrest_es",
    phone: "512-555-0150",
  },
  {
    key: "principal_northbrook_patel",
    id: stableId("staff", "principal_northbrook_patel"),
    displayName: "Mr. Ravi Patel",
    email: "rpatel@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "northbrook_ms",
    phone: "512-555-0160",
  },
  {
    key: "principal_westfield_brennan",
    id: stableId("staff", "principal_westfield_brennan"),
    displayName: "Ms. Erin Brennan",
    email: "ebrennan@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "westfield_ms",
    phone: "512-555-0170",
  },
  {
    key: "principal_cedar_falls_hs_thomas",
    id: stableId("staff", "principal_cedar_falls_hs_thomas"),
    displayName: "Dr. Marcus Thomas",
    email: "mthomas@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "cedar_falls_hs",
    phone: "512-555-0180",
  },
  {
    key: "principal_bridgewater_johnson",
    id: stableId("staff", "principal_bridgewater_johnson"),
    displayName: "Mr. Andre Johnson",
    email: "ajohnson@cedarfalls-isd.example",
    role: "administrator",
    homeSchool: "bridgewater_alt_hs",
    phone: "512-555-0190",
  },
  // ── Case managers (~1-2 per school) ──────────────────────────────────
  {
    key: "cm_alvarez",
    id: stableId("staff", "cm_alvarez"),
    displayName: "Ms. Diana Alvarez",
    email: "dalvarez@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "maple_grove_es",
    preferredLanguage: "es",
    phone: "512-555-0141",
  },
  {
    key: "cm_holloway",
    id: stableId("staff", "cm_holloway"),
    displayName: "Ms. Janelle Holloway",
    email: "jholloway@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "pinecrest_es",
    phone: "512-555-0151",
  },
  {
    key: "cm_brooks",
    id: stableId("staff", "cm_brooks"),
    displayName: "Mr. Devon Brooks",
    email: "dbrooks@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "northbrook_ms",
    phone: "512-555-0161",
  },
  {
    key: "cm_nguyen",
    id: stableId("staff", "cm_nguyen"),
    displayName: "Mr. Khanh Nguyen",
    email: "knguyen@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "westfield_ms",
    preferredLanguage: "vi",
    phone: "512-555-0171",
  },
  {
    key: "cm_carter",
    id: stableId("staff", "cm_carter"),
    displayName: "Ms. Renee Carter",
    email: "rcarter@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "cedar_falls_hs",
    phone: "512-555-0181",
  },
  {
    key: "cm_singleton",
    id: stableId("staff", "cm_singleton"),
    displayName: "Ms. Bree Singleton",
    email: "bsingleton@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "cedar_falls_hs",
    phone: "512-555-0182",
  },
  {
    key: "cm_morales",
    id: stableId("staff", "cm_morales"),
    displayName: "Mr. Hugo Morales",
    email: "hmorales@cedarfalls-isd.example",
    role: "case_manager",
    homeSchool: "bridgewater_alt_hs",
    preferredLanguage: "es",
    phone: "512-555-0191",
  },
  // ── Special-ed teachers ──────────────────────────────────────────────
  {
    key: "sped_chen",
    id: stableId("staff", "sped_chen"),
    displayName: "Ms. Ling Chen",
    email: "lchen@cedarfalls-isd.example",
    role: "special_ed_teacher",
    homeSchool: "maple_grove_es",
    phone: "512-555-0143",
  },
  {
    key: "sped_diaz",
    id: stableId("staff", "sped_diaz"),
    displayName: "Mr. Alejandro Diaz",
    email: "adiaz@cedarfalls-isd.example",
    role: "special_ed_teacher",
    homeSchool: "pinecrest_es",
    preferredLanguage: "es",
    phone: "512-555-0152",
  },
  {
    key: "sped_robinson",
    id: stableId("staff", "sped_robinson"),
    displayName: "Ms. Kim Robinson",
    email: "krobinson@cedarfalls-isd.example",
    role: "special_ed_teacher",
    homeSchool: "northbrook_ms",
    phone: "512-555-0162",
  },
  {
    key: "sped_lewis",
    id: stableId("staff", "sped_lewis"),
    displayName: "Mr. Tyrone Lewis",
    email: "tlewis@cedarfalls-isd.example",
    role: "special_ed_teacher",
    homeSchool: "cedar_falls_hs",
    phone: "512-555-0183",
  },
  // ── Gen-ed teachers (assigned to specific sections) ──────────────────
  // Elementary
  {
    key: "ged_perez",
    id: stableId("staff", "ged_perez"),
    displayName: "Ms. Adriana Pérez",
    email: "aperez@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "maple_grove_es",
    preferredLanguage: "es",
    phone: "512-555-0144",
  },
  {
    key: "ged_williams",
    id: stableId("staff", "ged_williams"),
    displayName: "Ms. Felicia Williams",
    email: "fwilliams@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "maple_grove_es",
    phone: "512-555-0145",
  },
  {
    key: "ged_sutton",
    id: stableId("staff", "ged_sutton"),
    displayName: "Mr. Brian Sutton",
    email: "bsutton@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "pinecrest_es",
    phone: "512-555-0153",
  },
  // Middle
  {
    key: "ged_khan",
    id: stableId("staff", "ged_khan"),
    displayName: "Mr. Imran Khan",
    email: "ikhan@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "northbrook_ms",
    phone: "512-555-0163",
  },
  {
    key: "ged_simmons",
    id: stableId("staff", "ged_simmons"),
    displayName: "Ms. Tasha Simmons",
    email: "tsimmons@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "northbrook_ms",
    phone: "512-555-0164",
  },
  {
    key: "ged_garcia",
    id: stableId("staff", "ged_garcia"),
    displayName: "Ms. Lourdes García",
    email: "lgarcia@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "westfield_ms",
    preferredLanguage: "es",
    phone: "512-555-0172",
  },
  // High
  {
    key: "ged_okafor_jr",
    id: stableId("staff", "ged_okafor_jr"),
    displayName: "Mr. Chinedu Okafor",
    email: "cokafor@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "cedar_falls_hs",
    phone: "512-555-0184",
  },
  {
    key: "ged_reyes",
    id: stableId("staff", "ged_reyes"),
    displayName: "Ms. Sofía Reyes",
    email: "sreyes@cedarfalls-isd.example",
    role: "gen_ed_teacher",
    homeSchool: "cedar_falls_hs",
    preferredLanguage: "es",
    phone: "512-555-0185",
  },
  // ── Related-service providers ────────────────────────────────────────
  {
    key: "rsp_slp_chen_lin",
    id: stableId("staff", "rsp_slp_chen_lin"),
    displayName: "Ms. Wei-Lin Chen, M.S. CCC-SLP",
    email: "wchen@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "slp",
    homeSchool: "district",
    phone: "512-555-0120",
  },
  {
    key: "rsp_slp_torres",
    id: stableId("staff", "rsp_slp_torres"),
    displayName: "Ms. Marisol Torres, M.A. CCC-SLP",
    email: "mtorres@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "slp",
    homeSchool: "district",
    preferredLanguage: "es",
    phone: "512-555-0121",
  },
  {
    key: "rsp_ot_cho",
    id: stableId("staff", "rsp_ot_cho"),
    displayName: "Mr. Min-Ho Cho, OTR/L",
    email: "mcho@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "ot",
    homeSchool: "district",
    phone: "512-555-0122",
  },
  {
    key: "rsp_pt_okonkwo",
    id: stableId("staff", "rsp_pt_okonkwo"),
    displayName: "Ms. Adaeze Okonkwo, PT",
    email: "aokonkwo@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "pt",
    homeSchool: "district",
    phone: "512-555-0123",
  },
  {
    key: "rsp_bcba_freeman",
    id: stableId("staff", "rsp_bcba_freeman"),
    displayName: "Dr. Cynthia Freeman, BCBA-D",
    email: "cfreeman@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "bcba",
    homeSchool: "district",
    phone: "512-555-0124",
  },
  {
    key: "rsp_counselor_powell",
    id: stableId("staff", "rsp_counselor_powell"),
    displayName: "Ms. Yvette Powell, LPC-S",
    email: "ypowell@cedarfalls-isd.example",
    role: "related_service_provider",
    discipline: "counselor",
    homeSchool: "district",
    phone: "512-555-0125",
  },
  // ── Surrogate parent on retainer ─────────────────────────────────────
  {
    key: "surrogate_advocate_jensen",
    id: stableId("staff", "surrogate_advocate_jensen"),
    displayName: "Ms. Carol Jensen (Surrogate Parent Advocate)",
    email: "cjensen@advocates.example",
    role: "transition_designee", // closest existing role; ADR-0007 surrogate edges qualify it
    homeSchool: "district",
    phone: "512-555-0199",
  },
];

/** Helper to look up a staff seed by key. Throws if the key isn't known. */
export function staffByKey(key: string): StaffSeed {
  const s = STAFF_SEEDS.find((x) => x.key === key);
  if (!s) throw new Error(`Unknown staff key: ${key}`);
  return s;
}

// ── Sections ────────────────────────────────────────────────────────────

export interface SectionSeed {
  id: string;
  schoolKey: SchoolKey;
  courseCode: string;
  title: string;
  teacherKey: string;
  scheduleBlock?: string;
}

/**
 * Sections — one teacher each. The seed enrolls students into sections
 * based on their grade level; gen-ed teachers see their roster on /today
 * and their unack'd-notice pattern on /ieps/:id/notify.
 *
 * `ela_3_khan_a` is deliberately Mr. Khan's section — the "implementer who
 * hasn't acknowledged any of his IEP notices" scenario lives there.
 */
export const SECTION_SEEDS: SectionSeed[] = [
  // Maple Grove Elementary — Ms. Pérez (grade 3) + Ms. Williams (grade 5)
  { id: stableId("sections", "maple_grove_es:ELA-3A"), schoolKey: "maple_grove_es", courseCode: "ELA-3A", title: "Reading & Writing 3A", teacherKey: "ged_perez", scheduleBlock: "08:30-09:20" },
  { id: stableId("sections", "maple_grove_es:MTH-3A"), schoolKey: "maple_grove_es", courseCode: "MTH-3A", title: "Mathematics 3A", teacherKey: "ged_perez", scheduleBlock: "09:30-10:20" },
  { id: stableId("sections", "maple_grove_es:ELA-5A"), schoolKey: "maple_grove_es", courseCode: "ELA-5A", title: "Reading & Writing 5A", teacherKey: "ged_williams", scheduleBlock: "10:30-11:20" },
  { id: stableId("sections", "maple_grove_es:MTH-5A"), schoolKey: "maple_grove_es", courseCode: "MTH-5A", title: "Mathematics 5A", teacherKey: "ged_williams", scheduleBlock: "12:30-13:20" },
  // Pinecrest Elementary — Mr. Sutton (grade 4)
  { id: stableId("sections", "pinecrest_es:ELA-4A"), schoolKey: "pinecrest_es", courseCode: "ELA-4A", title: "Reading & Writing 4A", teacherKey: "ged_sutton", scheduleBlock: "08:30-09:20" },
  { id: stableId("sections", "pinecrest_es:MTH-4A"), schoolKey: "pinecrest_es", courseCode: "MTH-4A", title: "Mathematics 4A", teacherKey: "ged_sutton", scheduleBlock: "09:30-10:20" },
  // Northbrook Middle — Mr. Khan (ELA 7) + Ms. Simmons (Math 7 + Science 7)
  { id: stableId("sections", "northbrook_ms:ELA-7A"), schoolKey: "northbrook_ms", courseCode: "ELA-7A", title: "ELA 7A — Khan", teacherKey: "ged_khan", scheduleBlock: "08:00-08:50" },
  { id: stableId("sections", "northbrook_ms:ELA-7B"), schoolKey: "northbrook_ms", courseCode: "ELA-7B", title: "ELA 7B — Khan", teacherKey: "ged_khan", scheduleBlock: "09:00-09:50" },
  { id: stableId("sections", "northbrook_ms:MTH-7A"), schoolKey: "northbrook_ms", courseCode: "MTH-7A", title: "Mathematics 7A", teacherKey: "ged_simmons", scheduleBlock: "10:00-10:50" },
  { id: stableId("sections", "northbrook_ms:SCI-7A"), schoolKey: "northbrook_ms", courseCode: "SCI-7A", title: "Science 7A", teacherKey: "ged_simmons", scheduleBlock: "13:00-13:50" },
  // Westfield Middle — Ms. García
  { id: stableId("sections", "westfield_ms:ELA-8A"), schoolKey: "westfield_ms", courseCode: "ELA-8A", title: "ELA 8A (Bilingual)", teacherKey: "ged_garcia", scheduleBlock: "08:00-08:50" },
  { id: stableId("sections", "westfield_ms:MTH-8A"), schoolKey: "westfield_ms", courseCode: "MTH-8A", title: "Mathematics 8A", teacherKey: "ged_garcia", scheduleBlock: "09:00-09:50" },
  // Cedar Falls High — Mr. Okafor (English I/II) + Ms. Reyes (Algebra I / Biology)
  { id: stableId("sections", "cedar_falls_hs:ENG-1A"), schoolKey: "cedar_falls_hs", courseCode: "ENG-1A", title: "English I — Okafor", teacherKey: "ged_okafor_jr", scheduleBlock: "08:00-08:50" },
  { id: stableId("sections", "cedar_falls_hs:ENG-2A"), schoolKey: "cedar_falls_hs", courseCode: "ENG-2A", title: "English II — Okafor", teacherKey: "ged_okafor_jr", scheduleBlock: "09:00-09:50" },
  { id: stableId("sections", "cedar_falls_hs:ALG-1A"), schoolKey: "cedar_falls_hs", courseCode: "ALG-1A", title: "Algebra I — Reyes", teacherKey: "ged_reyes", scheduleBlock: "10:00-10:50" },
  { id: stableId("sections", "cedar_falls_hs:BIO-1A"), schoolKey: "cedar_falls_hs", courseCode: "BIO-1A", title: "Biology I — Reyes", teacherKey: "ged_reyes", scheduleBlock: "13:00-13:50" },
];

/** Returns sections that students at the given school can enroll in. */
export function sectionsForSchool(schoolKey: SchoolKey): SectionSeed[] {
  return SECTION_SEEDS.filter((s) => s.schoolKey === schoolKey);
}

/**
 * Resolve the school records (id + dbName) keyed by SchoolKey. Returns
 * undefined for keys whose id hasn't been seeded yet (defensive).
 */
export function schoolName(key: SchoolKey): string {
  return SCHOOL_META[key].name;
}

export const SCHOOL_KEYS: SchoolKey[] = [
  "maple_grove_es",
  "pinecrest_es",
  "northbrook_ms",
  "westfield_ms",
  "cedar_falls_hs",
  "bridgewater_alt_hs",
];

export { SCHOOL_YEAR };

// Re-export the guardian type so families.ts can build off it without
// reaching into types.ts directly.
export type { GuardianSeed, StaffRoleSeed };
