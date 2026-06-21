/**
 * IEP profile schema — the §300.320 sections every IEP carries.
 *
 * Each section is a typed slot the federal-floor IEP type understands.
 * State plugins extend via `iepSectionExtensionPoint` (temp/iep-document-
 * design.md §10) without modifying these types.
 *
 * Zod / runtime validation is intentionally deferred — the v0 contract
 * is the TypeScript shape. When the composer surface lands, validation
 * lifts into a per-section validator the renderer also consults.
 */

export interface IepGoal {
  readonly id: string;
  readonly text: string;
  readonly baseline?: string;
  readonly target?: string;
   
  readonly measurementCadence?: string;
   
  readonly standardAlignment?: string;
   
  readonly linkedAccommodationIds?: readonly string[];
   
  readonly linkedServiceIds?: readonly string[];
}

export interface IepService {
  readonly id: string;
   
  readonly type: string;
  readonly minutesPerWeek?: number;
  readonly frequency?: string;
  readonly location?: string;
  readonly providerRole?: string;
  readonly startDate?: string;
  readonly endDate?: string;
}

export interface IepAccommodation {
  readonly id: string;
  readonly text: string;
   
  readonly scope?: string;
  readonly rationale?: string;
}

export interface IepProfile {
   
  readonly concerns?: string;
   
  readonly vision?: string;
   
  readonly plaafp?: string;
   
  readonly annualGoals: readonly IepGoal[];
   
  readonly services: readonly IepService[];
   
  readonly accommodations: readonly IepAccommodation[];
   
  readonly placement?: {
    readonly setting: string;
    readonly lreNonparticipationPercentage?: number;
    readonly lreExplanation?: string;
  };
   
  readonly serviceDates?: {
    readonly initiation: string;
    readonly duration?: string;
  };
   
  readonly transition?: {
    readonly postSecondaryGoals: readonly string[];
    readonly transitionServices: readonly string[];
    readonly coursesOfStudy?: readonly string[];
    readonly ageOfMajorityNoticeDate?: string;
  };
   
  readonly progressMeasurement?: string;
   
  readonly stateExtensions?: Readonly<Record<string, unknown>>;
   
  readonly effectiveFrom?: string;
  readonly effectiveTo?: string;
   
  readonly amendmentReason?: "annual_review" | "amendment" | "correction";
}

export const FEDERAL_REQUIRED_SIGNERS = [
  "parent",
  "lea_representative",
  "special_ed_teacher",
] as const;

export const FEDERAL_CONDITIONAL_SIGNERS = ["gen_ed_teacher"] as const;
