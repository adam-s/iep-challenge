// Seed: 1 tenant, 1 provider, 6 students, 12 goals across all 6 measurementType
// modes (2× per mode), no interactions. Wipes-and-reloads on every run so it's
// idempotent for dev iteration.
//
// Naming is invented for the dev sandbox ("Cheerful Island Elementary"); real
// student/provider names should never be in this file.

import { getDb } from "./client";
import {
  goals,
  ieps,
  iepVersions,
  interactions,
  persons,
  students,
  supportObligations,
  tenants,
} from "./schema";

// Deterministic PRNG keyed off the goal UUID — same goal seeds the same
// pattern across re-runs, so visual snapshots stay stable.
function mulberry32(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619) >>> 0;
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROMPT_TIERS = [
  "full_physical",
  "partial_physical",
  "model",
  "gestural",
  "verbal",
  "independent",
] as const;

const SETTINGS = [
  "resource room",
  "general ed classroom",
  "small group",
  "1:1 pull-out",
  "centers",
];

// Default step list used when a rubric/task-analysis goal has no
// per-goal step set defined. Generic enough that the printed Texas Task
// Analysis form has plausible content. A future goal-builder addition
// (goal.metadata.steps) would let teachers define real step names per
// goal; until then, every rubric goal seeds these.
const DEFAULT_RUBRIC_STEPS = [
  "Initiates the routine when cued",
  "Gathers needed materials",
  "Begins the first step independently",
  "Continues through the middle steps",
  "Completes the final step",
];

// Optional per-goal-id override for rubric step names. Empty by default
// because seeded goal ids are random UUIDs; a real installation would
// populate this from goal.metadata.steps.
const RUBRIC_STEPS: Record<string, string[]> = {};

type GenArgs = {
  tenantId: string;
  studentId: string;
  goalId: string;
  providerId: string;
  measurementType:
    | "trial"
    | "percent"
    | "frequency"
    | "duration"
    | "rate"
    | "rubric"
    | "interval";
  criterionValue: string | null;
  domain:
    | "academic"
    | "behavior"
    | "communication"
    | "motor"
    | "sel"
    | "adaptive"
    | "transition";
  seed: string;
};

function generateInteractionHistory(args: GenArgs) {
  const rng = mulberry32(args.seed);
  // Roughly 3 sessions/week × 12 weeks = 36 logs. Real teachers vary, so we
  // shake the count by ±20%.
  const baseCount = 36;
  const count = baseCount + Math.floor((rng() - 0.5) * 14);

  const now = Date.now();
  const startMs = now - 12 * 7 * 24 * 60 * 60 * 1000;
  const spanMs = now - startMs;

  // The teacher gradually fades prompts as the student gains independence.
  // promptIdx maps 0 → most prompted, 5 → independent. Linear-ish drift.
  const promptStart = 0; // full_physical
  const promptEnd = 5; // independent

  const crit = args.criterionValue ? Number(args.criterionValue) : null;

  // Trajectory shape — start near baseline, end near criterion with noise.
  // The progressFraction t goes from 0..1 over the 12-week span.
  const sample = (t: number, baseline: number, target: number, jitter: number) => {
    const trend = baseline + (target - baseline) * t;
    return Math.max(0, trend + (rng() - 0.5) * jitter);
  };

  type Row = typeof interactions.$inferInsert;
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    // Add some non-monotonic days; clip to [0,1].
    const tNoisy = Math.min(1, Math.max(0, t + (rng() - 0.5) * 0.08));
    const capturedAt = new Date(startMs + spanMs * tNoisy);

    const promptIdxRaw = promptStart + (promptEnd - promptStart) * tNoisy;
    // Add small per-trial jitter so back-to-back logs don't all read identical.
    const promptIdx = Math.min(
      5,
      Math.max(0, Math.round(promptIdxRaw + (rng() - 0.5) * 1.2)),
    );
    const promptLevel = PROMPT_TIERS[promptIdx];

    const setting = SETTINGS[Math.floor(rng() * SETTINGS.length)];
    const groupSize = rng() < 0.7 ? 1 : 2 + Math.floor(rng() * 3);

    const base: Row = {
      tenantId: args.tenantId,
      studentId: args.studentId,
      goalId: args.goalId,
      providerId: args.providerId,
      capturedAt,
      durationMinutes: 10 + Math.floor(rng() * 21), // 10-30 min sessions
      setting,
      groupSize,
      promptLevel,
      metadata: {},
    };

    switch (args.measurementType) {
      case "trial":
      case "percent": {
        const total = 10;
        const target = crit ?? 9;
        // For percent, crit is on a 0-100 scale; map to trials out of 10.
        const targetTrials =
          args.measurementType === "percent"
            ? Math.round((target / 100) * total)
            : Math.min(total, Math.max(1, Math.round(target)));
        const baselineTrials = Math.max(1, Math.round(targetTrials * 0.4));
        const correct = Math.min(
          total,
          Math.max(0, Math.round(sample(tNoisy, baselineTrials, targetTrials, 1.5))),
        );
        // Mirror the percentage into resultValue so the existing progress
        // endpoint (which avg's resultValue) returns a meaningful number for
        // sparklines on trial/percent goals.
        const pct = (correct / total) * 100;
        // Populate metadata.trials so the printed Texas form's 10-cell
        // response row fills. Synthesis at export time would also do this,
        // but writing it at seed time exercises the per-trial path the
        // capture UI uses — and shuffles success placement across trials
        // so the form doesn't always show the first N as correct.
        const successIdxs = new Set<number>();
        while (successIdxs.size < correct) {
          successIdxs.add(Math.floor(rng() * total));
        }
        const trials = Array.from({ length: total }, (_, i) => ({
          correct: successIdxs.has(i),
        }));
        rows.push({
          ...base,
          resultTrialsCorrect: correct,
          resultTrialsTotal: total,
          resultValue: String(pct),
          metadata: { ...base.metadata, trials },
        });
        break;
      }
      case "frequency": {
        const target = crit ?? 4;
        const value = Math.round(sample(tNoisy, 1, target, 1.2));
        rows.push({ ...base, resultValue: String(value) });
        break;
      }
      case "duration": {
        // criterion in seconds; baseline = 20% of target.
        const target = crit ?? 600;
        const baseline = Math.max(30, target * 0.2);
        const value = Math.round(sample(tNoisy, baseline, target, target * 0.15));
        // Synthesize a single Start/End episode aligned with the captured
        // time so the printed Duration form's Start Time / End Time cells
        // fill rather than sit blank. Real captures with multiple episodes
        // would push more entries here.
        const startedAt = capturedAt.toISOString();
        const endedAt = new Date(capturedAt.getTime() + value * 1000).toISOString();
        rows.push({
          ...base,
          resultValue: String(value),
          metadata: {
            ...base.metadata,
            intervals: [{ startedAt, endedAt }],
          },
        });
        break;
      }
      case "rate": {
        // count per minute, criterion is the count-per-minute target.
        const target = crit ?? 60;
        const baseline = Math.max(5, target * 0.3);
        const minutes = 1; // standardize for sparkline simplicity
        const count = Math.round(sample(tNoisy, baseline, target, target * 0.18));
        rows.push({
          ...base,
          resultValue: String(count / minutes),
          // Stash the raw breakdown in metadata for any future surface.
          metadata: { count, minutes },
        });
        break;
      }
      case "rubric": {
        const target = crit ?? 3;
        const value = Math.min(target, Math.max(0, Math.round(sample(tNoisy, 0, target, 0.7))));
        // Populate metadata.steps so the Task Analysis form's Steps table
        // fills. The step *names* come from the goal-level RUBRIC_STEPS
        // map (per goal id below); the support code per step jitters
        // toward I (independent) as t → 1, mirroring the prompt fade in
        // the headline.
        const steps = (RUBRIC_STEPS[args.goalId] ?? DEFAULT_RUBRIC_STEPS).map(
          (name) => {
            const tier = Math.min(
              5,
              Math.max(0, Math.round(promptIdxRaw + (rng() - 0.5) * 1.5)),
            );
            return { name, promptLevel: PROMPT_TIERS[tier] };
          },
        );
        rows.push({
          ...base,
          resultValue: String(value),
          metadata: { ...base.metadata, steps },
        });
        break;
      }
      case "interval": {
        // 10-cell grid, observed cells trends from 3 → criterion.
        const total = 10;
        const targetObserved = crit
          ? Math.round((Number(crit) / 100) * total)
          : 8;
        const observed = Math.min(
          total,
          Math.max(0, Math.round(sample(tNoisy, 3, targetObserved, 1.4))),
        );
        const cells = Array.from({ length: total }, (_, idx) => ({
          index: idx,
          observed: idx < observed,
        }));
        const method = ["MTS", "WI", "PI"][Math.floor(rng() * 3)];
        rows.push({
          ...base,
          resultValue: String(observed * 10),
          metadata: {
            intervalRecording: {
              method,
              intervalCount: total,
              observationLengthMin: 20,
              cells,
            },
          },
        });
        break;
      }
    }

    // For behavior goals, tack on an ABC record on roughly every 4th log
    // (the FBA fixture data the export pipelines look for).
    if (args.domain === "behavior" && i % 4 === 0) {
      const last = rows[rows.length - 1] as Record<string, unknown>;
      last.metadata = {
        ...((last.metadata as Record<string, unknown>) ?? {}),
        abc: {
          antecedent: "Transition cue from teacher",
          behavior: "Student raised hand and waited",
          consequence: "Teacher acknowledged and called on student",
          effect: "Student contributed appropriately to discussion",
        },
        behaviorFunction: "attention",
      };
    }
  }

  // Order chronologically — DB doesn't care, but it makes a manual SQL
  // peek read naturally.
  rows.sort((a, b) => (a.capturedAt as Date).getTime() - (b.capturedAt as Date).getTime());
  return rows;
}

async function main() {
  const db = getDb();

  // Wipe in FK-safe order. interactions FK→goals/students/persons/tenants;
  // goals FK→iep_versions FK→ieps FK→students FK→tenants; persons FK→tenants.
  // support_obligations FK→iep_versions/tenants — wipe before iep_versions
  // even though the cascade from tenants would handle it; explicit deletes
  // here mean a future change that drops the cascade won't silently leak
  // orphaned supports.
  await db.delete(interactions);
  await db.delete(goals);
  await db.delete(supportObligations);
  await db.delete(iepVersions);
  await db.delete(ieps);
  await db.delete(students);
  await db.delete(persons);
  await db.delete(tenants);

  const [tenant] = await db
    .insert(tenants)
    .values({
      name: "Cheerful Island Elementary",
      slug: "cheerful-island",
    })
    .returning();

  const [provider] = await db
    .insert(persons)
    .values({
      tenantId: tenant.id,
      displayName: "Ms. Avery (Resource Teacher)",
      email: "avery@cheerful.example",
      preferredLanguage: "en",
    })
    .returning();

  // Stage 2: vary eligibility_category across Texas-14; one student emergent
  // bilingual. The values below are real Texas eligibility-condition labels
  // (Deaf or Hard of Hearing instead of "Auditory Impairment", Emotional
  // Disability instead of "Emotional Disturbance"). See enums.ts citation.
  const studentRows = await db
    .insert(students)
    .values([
      {
        tenantId: tenant.id,
        legalName: "A. Adams",
        gradeLevel: "K",
        eligibilityCategories: ["specific_learning_disability"],
      },
      {
        tenantId: tenant.id,
        legalName: "B. Bell",
        gradeLevel: "1",
        eligibilityCategories: ["autism"],
      },
      {
        // Demonstrates multi-eligibility: speech impairment co-occurring
        // with SLD is one of Texas's most-common multi-condition profiles.
        tenantId: tenant.id,
        legalName: "C. Carter",
        gradeLevel: "2",
        eligibilityCategories: [
          "speech_impairment",
          "specific_learning_disability",
        ],
        isEmergentBilingual: true,
      },
      {
        tenantId: tenant.id,
        legalName: "D. Diaz",
        gradeLevel: "3",
        eligibilityCategories: ["other_health_impairment"],
      },
      {
        tenantId: tenant.id,
        legalName: "E. Evans",
        gradeLevel: "4",
        eligibilityCategories: ["emotional_disability"],
      },
      {
        tenantId: tenant.id,
        legalName: "F. Foster",
        gradeLevel: "5",
        eligibilityCategories: ["intellectual_disability"],
      },
    ])
    .returning();

  // 12 goal templates covering all 7 measurementType modes (Stage 2 adds
  // `interval`). The first four also populate Texas's four critical
  // components of a measurable annual goal — timeframe / conditions /
  // observable_behavior / criterion — so the future goal-editor scaffold
  // has examples without us authoring them later.
  const goalTemplates: Array<{
    statement: string;
    domain:
      | "academic"
      | "behavior"
      | "communication"
      | "motor"
      | "sel"
      | "adaptive"
      | "transition";
    measurementType:
      | "trial"
      | "percent"
      | "frequency"
      | "duration"
      | "rate"
      | "rubric"
      | "interval";
    target: string;
    criterionValue: string | null;
    criterionUnit: string | null;
    timeframe?: string;
    conditions?: string;
    observableBehavior?: string;
    criterion?: string;
  }> = [
    {
      statement: "Identify uppercase letters by name from a field of 5",
      domain: "academic",
      measurementType: "percent",
      target: "80% across 4 of 5 trials",
      criterionValue: "80",
      criterionUnit: "percent",
      timeframe: "By the end of the IEP year",
      conditions: "Given a 5-letter array of upper-case letters",
      observableBehavior:
        "Will identify the named letter by pointing or selecting",
      criterion: "with 80% accuracy across 4 of 5 trials",
    },
    {
      statement: "Solve single-digit addition facts (sums to 10)",
      domain: "academic",
      measurementType: "percent",
      target: "85% across 4 of 5 trials",
      criterionValue: "85",
      criterionUnit: "percent",
      timeframe: "By the end of the IEP year",
      conditions:
        "Given 10 single-digit addition problems (sums to 10) on paper",
      observableBehavior: "Will compute the sum",
      criterion: "with 85% accuracy across 4 of 5 trials",
    },
    {
      statement:
        "Initiate hand-raising before contributing to a group discussion",
      domain: "behavior",
      measurementType: "frequency",
      target: "≥4 occurrences per 30 min observation",
      criterionValue: "4",
      criterionUnit: "events per 30 min",
      timeframe: "By the end of the IEP year",
      conditions: "During whole-group instruction in math or reading",
      observableBehavior:
        "Student will raise hand and wait to be called on before contributing",
      criterion: "at least 4 times per 30-minute observation",
    },
    {
      statement: "Complete classroom transitions without prompting",
      domain: "behavior",
      measurementType: "frequency",
      target: "≥3 transitions per session",
      criterionValue: "3",
      criterionUnit: "transitions",
      timeframe: "By the end of the IEP year",
      conditions: "Across the school day during scheduled transitions",
      observableBehavior:
        "Student will move to the next location independently within 30 seconds",
      criterion: "for at least 3 transitions per session",
    },
    {
      statement: "Sustain on-task attention during independent reading",
      domain: "academic",
      measurementType: "duration",
      target: "≥10 minutes",
      criterionValue: "600",
      criterionUnit: "seconds",
    },
    {
      statement:
        "Maintain on-task behavior during 20-minute independent reading",
      domain: "behavior",
      measurementType: "interval",
      target: "≥8 of 10 intervals (whole interval)",
      criterionValue: "80",
      criterionUnit: "percent of intervals",
    },
    {
      statement: "Read grade-level passages with accuracy",
      domain: "academic",
      measurementType: "rate",
      target: "≥60 words correct per minute",
      criterionValue: "60",
      criterionUnit: "words per minute",
    },
    {
      statement: "Compute math facts fluently",
      domain: "academic",
      measurementType: "rate",
      target: "≥30 digits correct per minute",
      criterionValue: "30",
      criterionUnit: "digits per minute",
    },
    {
      statement: "Demonstrate self-regulation during structured choice tasks",
      domain: "sel",
      measurementType: "rubric",
      target: "Independent (rubric level 3)",
      criterionValue: "3",
      criterionUnit: "rubric (0–3)",
    },
    {
      statement: "Use a turn-taking script during peer play",
      domain: "communication",
      measurementType: "rubric",
      target: "Independent (rubric level 3)",
      criterionValue: "3",
      criterionUnit: "rubric (0–3)",
    },
    {
      statement: "Tie shoelaces independently using a 7-step task analysis",
      domain: "adaptive",
      measurementType: "trial",
      target: "5 of 5 steps independent",
      criterionValue: "5",
      criterionUnit: "steps",
    },
    {
      statement:
        "Articulate /r/ in initial position of single-syllable words",
      domain: "communication",
      measurementType: "trial",
      target: "9 of 10 trials independent",
      criterionValue: "9",
      criterionUnit: "trials",
    },
  ];

  for (let i = 0; i < studentRows.length; i++) {
    const student = studentRows[i];

    const [iep] = await db
      .insert(ieps)
      .values({
        tenantId: tenant.id,
        studentId: student.id,
        status: "active",
        initialEffectiveDate: "2025-09-01",
      })
      .returning();

    const [iepVersion] = await db
      .insert(iepVersions)
      .values({
        tenantId: tenant.id,
        iepId: iep.id,
        versionNumber: 1,
        effectiveAt: new Date("2025-09-01T00:00:00Z"),
        approvalState: "effective",
        summary: `IEP v1 for ${student.legalName}`,
      })
      .returning();

    // Each student gets 2 goals: positions [i*2, i*2+1] in the template list.
    const studentGoals = [
      goalTemplates[i * 2],
      goalTemplates[i * 2 + 1],
    ];

    const insertedGoals = await db
      .insert(goals)
      .values(
        studentGoals.map((g) => ({
          tenantId: tenant.id,
          iepVersionId: iepVersion.id,
          domain: g.domain,
          statement: g.statement,
          baseline: "See annual review notes.",
          target: g.target,
          measurementMethod: g.target,
          measurementType: g.measurementType,
          criterionValue: g.criterionValue,
          criterionUnit: g.criterionUnit,
          timeframe: g.timeframe ?? null,
          conditions: g.conditions ?? null,
          observableBehavior: g.observableBehavior ?? null,
          criterion: g.criterion ?? null,
          reportingCadence: "Quarterly",
          ownerKind: "person" as const,
          ownerId: provider.id,
        })),
      )
      .returning();

    // 12 weeks of interaction history per goal — enough data points for
    // sparklines, trend ribbons, and progress dials to show real motion. The
    // generator trends results from baseline toward criterion with weekly
    // noise so the visualizations feel like real student progress, not a
    // perfect line.
    for (let gi = 0; gi < insertedGoals.length; gi++) {
      const goal = insertedGoals[gi];
      const tmpl = studentGoals[gi];
      const rows = generateInteractionHistory({
        tenantId: tenant.id,
        studentId: student.id,
        goalId: goal.id,
        providerId: provider.id,
        measurementType: tmpl.measurementType,
        criterionValue: tmpl.criterionValue,
        domain: tmpl.domain,
        // Stable seed so a re-run produces identical history (great for
        // visual diff when iterating on the chart components).
        seed: goal.id,
      });
      if (rows.length > 0) {
        await db.insert(interactions).values(rows);
      }
    }

    // One example support per student so the dashboard's Supports tab and
    // the supports CRUD endpoints have a fixture to exercise. Cycles
    // through the support_type enum so multiple categories appear.
    const supportTemplates = [
      {
        supportType: "accommodation" as const,
        description: "Extended time on assessments (1.5×).",
        settingScope: "All academic settings",
        frequency: "Per assessment",
      },
      {
        supportType: "supplementary_aid" as const,
        description: "Visual schedule with task icons.",
        settingScope: "Classroom",
        frequency: "Daily",
      },
      {
        supportType: "modification" as const,
        description: "Reduced item count on weekly quizzes (5 of 10).",
        settingScope: "Math, Reading",
        frequency: "Weekly",
      },
      {
        supportType: "support_for_school_personnel" as const,
        description: "Quarterly behavior-coaching consult for classroom team.",
        settingScope: "All settings",
        frequency: "Quarterly",
      },
      {
        supportType: "assistive_technology" as const,
        description: "Speech-to-text on writing tasks.",
        settingScope: "Writing block",
        frequency: "Daily",
      },
      {
        supportType: "accommodation" as const,
        description: "Preferential seating near point of instruction.",
        settingScope: "All academic settings",
        frequency: "Daily",
      },
    ];
    const tmpl = supportTemplates[i % supportTemplates.length];
    await db.insert(supportObligations).values({
      tenantId: tenant.id,
      iepVersionId: iepVersion.id,
      supportType: tmpl.supportType,
      description: tmpl.description,
      settingScope: tmpl.settingScope,
      frequency: tmpl.frequency,
      responsiblePartyKind: "person" as const,
      responsiblePartyId: provider.id,
    });
  }

  console.log(
    `Seeded: 1 tenant, 1 provider, ${studentRows.length} students, ${
      studentRows.length * 2
    } goals, ${studentRows.length} supports (covering all 7 measurementType modes including interval).`,
  );

  // Close pooled connection so tsx exits.
  // Reach into the singleton because client.ts doesn't expose end().
  const pool = (
    globalThis as typeof globalThis & {
      __iepAssessmentPostgres?: { end: () => Promise<void> };
    }
  ).__iepAssessmentPostgres;
  await pool?.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
