/**
 * Synthetic data generator — archetype-driven realism upgrade.
 *
 * Wipes the SQLite DB and seeds a 12-student × 120-day caseload with
 * persistent per-student "story" archetypes. Each archetype drives
 * trajectory shape (fast learner / plateaued / regressed-recovered /
 * recently-mastered / late-starter / struggling / behavior-reduction)
 * AND goal mix. Every result goes through createResult so server-side
 * Zod validation runs on synthetic data exactly as on real captures.
 *
 * Usage:
 *   pnpm --filter @iep/desktop synth                       # 12 / 120
 *   pnpm --filter @iep/desktop synth -- --students=18 --days=180
 *
 * Realism features layered into the dataset:
 *   - archetype-shaped trajectories (logistic ramp, plateau, dip, descent)
 *   - SMART-format goal language
 *   - per-student attendance + class-wide gap days + a holiday week
 *   - 2 reduction goals (problem behavior, descending trajectory)
 *   - phase markers: baseline + 1–2 mid-intervention adjustments + maintenance
 *   - notes on ~15% of captures
 *   - ABC entries are function-coherent per student (escape / attention / …)
 *   - goal status mix: ~25% met, ~8% discontinued, rest active
 */
import fs from "node:fs";
import path from "node:path";

const FLAGS = parseFlags(process.argv.slice(2));
const N_STUDENTS = Number(FLAGS.students ?? "12");
const N_DAYS = Number(FLAGS.days ?? "120");
const SEED = Number(FLAGS.seed ?? "1");

// --- 1. Wipe DB before importing the client (so it recreates fresh) -------

const dbPath = path.resolve(process.cwd(), "data/app.db");
for (const ext of ["", "-shm", "-wal"]) {
  const p = dbPath + ext;
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

type Queries = typeof import("../src/lib/db/queries");
let createStudent: Queries["createStudent"];
let createTemplate: Queries["createTemplate"];
let createGoal: Queries["createGoal"];
let addPhase: Queries["addPhase"];
let createObserver: Queries["createObserver"];
let createResult: Queries["createResult"];
let markGoalStatus: Queries["markGoalStatus"];

// --- 2. Deterministic PRNG (mulberry32) -----------------------------------

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)]!;
}
function uniform(lo: number, hi: number) {
  return lo + rand() * (hi - lo);
}
function gauss(mu: number, sigma: number): number {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
function bern(p: number) {
  return rand() < p;
}

// --- 3. Archetypes --------------------------------------------------------

type Archetype =
  | "fast-learner"
  | "steady"
  | "plateaued"
  | "regressed-recovered"
  | "late-starter"
  | "recently-mastered"
  | "struggling"
  | "behavior-reduction";

type ArchetypeSpec = {
  baselineLevel: [number, number];   // 0..1 abstract performance
  learningGain: [number, number];    // (target - baseline) achieved at maintenance, ratio
  noiseSigma: [number, number];
  attendance: [number, number];
  // Trajectory shape modifiers (all optional):
  earlyMasterAtFrac?: number;        // hit target by this fraction of window
  midDip?: { startFrac: number; endFrac: number; depth: number };
  lateStartFrac?: number;            // baseline before this fraction, no captures
  plateauBelowTargetBy?: number;     // never approach target by less than this
};

const ARCHETYPES: Record<Archetype, ArchetypeSpec> = {
  "fast-learner": {
    baselineLevel: [0.25, 0.4],
    learningGain: [0.85, 0.95],
    noiseSigma: [0.05, 0.08],
    attendance: [0.92, 0.97],
    earlyMasterAtFrac: 0.55,
  },
  steady: {
    baselineLevel: [0.18, 0.32],
    learningGain: [0.7, 0.85],
    noiseSigma: [0.07, 0.11],
    attendance: [0.88, 0.95],
  },
  plateaued: {
    baselineLevel: [0.2, 0.35],
    learningGain: [0.45, 0.6],
    noiseSigma: [0.06, 0.1],
    attendance: [0.86, 0.94],
    plateauBelowTargetBy: 0.18,
  },
  "regressed-recovered": {
    baselineLevel: [0.15, 0.28],
    learningGain: [0.75, 0.9],
    noiseSigma: [0.08, 0.13],
    attendance: [0.85, 0.93],
    midDip: { startFrac: 0.45, endFrac: 0.7, depth: 0.18 },
  },
  "late-starter": {
    baselineLevel: [0.2, 0.32],
    learningGain: [0.55, 0.72],
    noiseSigma: [0.06, 0.1],
    attendance: [0.88, 0.95],
    lateStartFrac: 0.55,
  },
  "recently-mastered": {
    // Hits criterion early in the window.
    baselineLevel: [0.15, 0.28],
    learningGain: [0.95, 1.05],
    noiseSigma: [0.05, 0.09],
    attendance: [0.92, 0.97],
    earlyMasterAtFrac: 0.7,
  },
  struggling: {
    baselineLevel: [0.08, 0.2],
    learningGain: [0.15, 0.3],
    noiseSigma: [0.08, 0.14],
    attendance: [0.78, 0.9],
    plateauBelowTargetBy: 0.4,
  },
  "behavior-reduction": {
    // For reduction goals, baselineLevel = high (lots of behavior),
    // target is low. learningGain still ∈ (0,1] but applied to a
    // descending sigmoid.
    baselineLevel: [0.55, 0.75],
    learningGain: [0.7, 0.88],
    noiseSigma: [0.07, 0.12],
    attendance: [0.85, 0.93],
  },
};

// Archetype mix for 12 students: balanced toward middle.
const ARCHETYPE_PLAN: Archetype[] = [
  "fast-learner",
  "fast-learner",
  "steady",
  "steady",
  "plateaued",
  "plateaued",
  "regressed-recovered",
  "late-starter",
  "recently-mastered",
  "struggling",
  "behavior-reduction",
  "behavior-reduction",
];

// --- 4. Name + setting + observer banks -----------------------------------

const FIRST_NAMES = [
  "Aiyana", "Marcus", "Priya", "Noah", "Maya", "Diego", "Aisha",
  "Liam", "Zoe", "Tomás", "Sofia", "Eli", "Kira", "Oren", "Nia",
  "Theo", "Lila", "Sam", "Ines", "Jasper", "Naomi", "Kenji",
] as const;
const LAST_NAMES = [
  "Reyes", "Torres", "Sharma", "Kim", "Patel", "Nguyen",
  "Cohen", "Mendez", "Brooks", "Okafor", "Singh", "Park", "Hayes",
  "Lopez", "Walker", "Foster", "Yamada", "Diallo", "Schmidt", "Greene",
] as const;
const GRADES = ["3", "4", "5", "6"] as const;

const SETTINGS = [
  "Classroom",
  "Small group",
  "1:1 with teacher",
  "Library",
  "Specials",
  "Lunch",
  "Hallway",
  "Recess",
] as const;

const OBSERVER_BANK = [
  { name: "Ms. Alvarez", role: "Teacher" },
  { name: "Mr. Patel", role: "Co-teacher" },
  { name: "Ms. Brooks", role: "Para" },
  { name: "Mr. Okafor", role: "Specialist" },
] as const;

// --- 5. SMART goal language banks -----------------------------------------

type GoalSpec = {
  kind: string;
  nickname: string;     // short label for headers and cards
  stimulus: string;
  behavior: string;
  criterionType: "percent" | "count" | "minutes" | "rate" | "steps_independent";
  criterionTarget: number;
  scale?: number;       // for count/minutes/rate goals — maps level → value
  taskRoutine?: string; // for task-analysis
  chartFloor?: number;  // stable Y-axis bounds
  chartCeiling?: number;
};

const GOAL_BANK: GoalSpec[] = [
  // --- Trial-by-trial (percent) ---
  {
    kind: "trial-by-trial",
    nickname: "Letter sounds",
    stimulus: "a flashcard set of lowercase letters a–z",
    behavior: "identify the corresponding letter sound",
    criterionType: "percent",
    criterionTarget: 0.85,
    chartFloor: 0,
    chartCeiling: 1,
  },
  {
    kind: "trial-by-trial",
    nickname: "Sight words",
    stimulus: "a 1st-grade Dolch sight word list",
    behavior: "read each word aloud within 3 seconds",
    criterionType: "percent",
    criterionTarget: 0.8,
    chartFloor: 0,
    chartCeiling: 1,
  },
  {
    kind: "trial-by-trial",
    nickname: "Addition within 10",
    stimulus: "single-digit addition problems within 10",
    behavior: "produce the correct sum",
    criterionType: "percent",
    criterionTarget: 0.9,
    chartFloor: 0,
    chartCeiling: 1,
  },
  {
    kind: "trial-by-trial",
    nickname: "Vocabulary labels",
    stimulus: "a set of 10 functional vocabulary picture cards",
    behavior: "label each item independently",
    criterionType: "percent",
    criterionTarget: 0.8,
    chartFloor: 0,
    chartCeiling: 1,
  },
  // --- Interval (percent observed) ---
  {
    kind: "interval",
    nickname: "On-task during reading",
    stimulus: "whole-group reading instruction",
    behavior: "remain on-task (eyes on speaker, materials in hand)",
    criterionType: "percent",
    criterionTarget: 0.8,
    chartFloor: 0,
    chartCeiling: 1,
  },
  {
    kind: "interval",
    nickname: "In-seat behavior",
    stimulus: "independent work time",
    behavior: "remain in assigned seat with materials out",
    criterionType: "percent",
    criterionTarget: 0.75,
    chartFloor: 0,
    chartCeiling: 1,
  },
  // --- Frequency (count up) ---
  {
    kind: "frequency",
    nickname: "Hand-raise to speak",
    stimulus: "the morning meeting",
    behavior: "raise her hand and wait to be called on before contributing",
    criterionType: "count",
    criterionTarget: 8,
    scale: 12,
    chartFloor: 0,
    chartCeiling: 14,
  },
  {
    kind: "frequency",
    nickname: "Requests a break",
    stimulus: "small-group instruction",
    behavior: "use a hand signal to request a break",
    criterionType: "count",
    criterionTarget: 4,
    scale: 6,
    chartFloor: 0,
    chartCeiling: 8,
  },
  // --- Duration (minutes) ---
  {
    kind: "duration",
    nickname: "Reading endurance",
    stimulus: "an independent reading block",
    behavior: "sustain attention on a self-selected book",
    criterionType: "minutes",
    criterionTarget: 15,
    scale: 22,
    chartFloor: 0,
    chartCeiling: 22,
  },
  {
    kind: "duration",
    nickname: "Math task engagement",
    stimulus: "a math task with 5 multi-step problems",
    behavior: "remain engaged from prompt to completion",
    criterionType: "minutes",
    criterionTarget: 12,
    scale: 18,
    chartFloor: 0,
    chartCeiling: 18,
  },
  // --- Task analysis (steps independent) ---
  {
    kind: "task-analysis",
    nickname: "Hand-washing",
    stimulus: "an 8-step hand-washing routine",
    behavior: "complete each step independently",
    criterionType: "steps_independent",
    criterionTarget: 7,
    taskRoutine: "Hand washing routine",
    chartFloor: 0,
    chartCeiling: 8,
  },
  {
    kind: "task-analysis",
    nickname: "Backpack routine",
    stimulus: "the end-of-day backpack-packing routine",
    behavior: "complete each step independently",
    criterionType: "steps_independent",
    criterionTarget: 5,
    taskRoutine: "Pack backpack at end of day",
    chartFloor: 0,
    chartCeiling: 6,
  },
];

// Reduction goals (descending trajectory). behavior-reduction archetype
// students each get one of these.
const REDUCTION_BANK: GoalSpec[] = [
  {
    kind: "frequency",
    nickname: "Aggressive incidents",
    stimulus: "the school day (8a–3p)",
    behavior: "engage in aggressive incidents (hitting, kicking, throwing)",
    criterionType: "count",
    criterionTarget: 1,
    scale: 7,
    chartFloor: 0,
    chartCeiling: 8,
  },
  {
    kind: "interval",
    nickname: "Off-task vocalizations",
    stimulus: "scheduled academic blocks",
    behavior: "engage in off-task vocalizations",
    criterionType: "percent",
    criterionTarget: 0.2,
    chartFloor: 0,
    chartCeiling: 1,
  },
  {
    kind: "abc",
    nickname: "Transition incidents",
    stimulus: "non-preferred academic transitions",
    behavior: "engage in interfering behavior (verbal protests, elopement)",
    criterionType: "count",
    criterionTarget: 1,
    scale: 5,
    chartFloor: 0,
    chartCeiling: 6,
  },
];

const TASK_ROUTINES: Record<string, string[]> = {
  "Hand washing routine": [
    "Turn on water",
    "Wet hands",
    "Apply soap",
    "Lather for 20 seconds",
    "Rinse hands",
    "Turn off water",
    "Dry hands with towel",
    "Throw away towel",
  ],
  "Pack backpack at end of day": [
    "Get backpack from cubby",
    "Place folders inside",
    "Add lunchbox",
    "Zip backpack",
    "Put on shoulders",
    "Push in chair",
  ],
};

// --- 6. Phase name banks --------------------------------------------------

const PHASE_NAMES_ACADEMIC = [
  "Added visual cue",
  "Switched to morning small group",
  "Token board introduced",
  "Reduced to 5-trial probes",
  "Parent consult — at-home practice",
  "Paired with peer model",
  "Increased prompt-fade rate",
] as const;

const PHASE_NAMES_REDUCTION = [
  "Antecedent strategy added",
  "Replacement behavior taught",
  "FBA review with team",
  "Reduced demand schedule",
  "Visual schedule added",
] as const;

// --- 7. Notes banks per widget kind ---------------------------------------

const NOTES: Record<string, string[]> = {
  frequency: [
    "Resumed after a movement break",
    "Hallway noise distracted around minute 12",
    "Used hand signal independently",
    "Calm morning — fewer redirects needed",
    "Below threshold for first time this week",
  ],
  duration: [
    "Sustained through the whole block",
    "Needed two redirects mid-way",
    "Strong start, faded around minute 10",
    "Read in a quiet corner, less stimuli",
  ],
  interval: [
    "Strong start, faded after minute 6",
    "On-task during reading, off during writing",
    "Quiet classroom helped",
    "Peer interruption broke focus",
  ],
  "trial-by-trial": [
    "Two near-misses on trials 6 and 8",
    "Refused mid-set, resumed after one-minute break",
    "Most errors on first three trials — warmed up",
    "Independent across all trials for first time",
  ],
  "task-analysis": [
    "Independent on first three steps for the first time",
    "Forgot step 4 again; reviewed and re-taught",
    "Smooth flow start-to-finish",
    "Used picture cue card without prompt",
  ],
  abc: [] as string[],
};

// --- 8. ABC function-coherent chains --------------------------------------

type AbcFunction = "escape" | "attention" | "tangible" | "sensory";

const ABC_CHAINS: Record<
  AbcFunction,
  {
    antecedent: string;
    behavior: string;
    consequence: string;
    effect: string;
  }[]
> = {
  escape: [
    {
      antecedent: "Worksheet placed in front of student",
      behavior: "Put head down and refused to start",
      consequence: "Offered movement break, materials removed briefly",
      effect: "Behavior stopped within 2 minutes",
    },
    {
      antecedent: "Asked to transition to math block",
      behavior: "Yelled and left assigned seat",
      consequence: "Co-teacher walked student to calm-down corner",
      effect: "Returned to task within 5 minutes",
    },
  ],
  attention: [
    {
      antecedent: "Teacher gave 1:1 attention to a peer",
      behavior: "Yelled out a non-contextual phrase",
      consequence: "Teacher redirected with eye contact and reminder",
      effect: "Behavior decreased within 30 seconds",
    },
    {
      antecedent: "Class working independently, low adult attention",
      behavior: "Tapped desk loudly and made faces",
      consequence: "Para approached and prompted quiet work",
      effect: "Behavior stopped immediately when adult close",
    },
  ],
  tangible: [
    {
      antecedent: "Asked to put away preferred fidget",
      behavior: "Threw fidget to the floor",
      consequence: "Gave 1-minute warning then removed firmly",
      effect: "Behavior continued briefly, then stopped",
    },
    {
      antecedent: "Denied access to iPad",
      behavior: "Banged on the bin where iPads are stored",
      consequence: "Offered alternative preferred activity",
      effect: "Behavior stopped after switch",
    },
  ],
  sensory: [
    {
      antecedent: "Loud noise from hallway",
      behavior: "Covered ears and rocked",
      consequence: "Offered noise-canceling headphones",
      effect: "Behavior decreased within 30 seconds",
    },
    {
      antecedent: "Fluorescent lights flickered",
      behavior: "Pulled hood over head, head down",
      consequence: "Moved to seat near window with natural light",
      effect: "Behavior stopped within 1 minute",
    },
  ],
};

// Variant entries used to add the ~30% non-pattern noise.
const ABC_ALT_ANTECEDENTS = [
  "Unstructured group time started",
  "Peer entered personal space",
  "Asked to share materials",
] as const;
const ABC_ALT_BEHAVIORS = [
  "Cried softly for ~2 minutes",
  "Pushed peer's arm lightly",
  "Walked away from group",
] as const;
const ABC_ALT_CONSEQUENCES = [
  "Acknowledged feeling, used calm-down strip",
  "Co-regulated with adult breathing",
  "Offered choice between two tasks",
] as const;
const ABC_ALT_EFFECTS = [
  "No noticeable change",
  "Behavior continued ~3 minutes then stopped",
  "Behavior decreased gradually",
] as const;

// --- 9. Trajectory ---------------------------------------------------------

type StudentProfile = {
  id: string;
  archetype: Archetype;
  firstName: string;
  lastName: string;
  baselineLevel: number;
  learningGain: number;
  noiseSigma: number;
  attendance: number;
  abcFunction: AbcFunction;
};

function levelAtDay(
  s: StudentProfile,
  dayIdx: number,
  totalDays: number,
  reduction: boolean,
): number | null {
  const spec = ARCHETYPES[s.archetype];

  // Late-starter: no captures before lateStartFrac.
  if (spec.lateStartFrac !== undefined) {
    const startDay = Math.floor(spec.lateStartFrac * totalDays);
    if (dayIdx < startDay) return null;
  }

  const baselineLen = Math.max(7, Math.floor(totalDays * 0.12));
  const maintenanceStart = Math.floor(totalDays * 0.85);

  // For reduction: baselineLevel is high, target is low.
  // For academic: baselineLevel is low, "target" approaches 1.0.
  // We model abstract `level` ∈ [0, 1]:
  //   academic: level rises from baselineLevel → close to 1 (criterion at ≈0.8 typically)
  //   reduction: level falls from baselineLevel → near 0 (criterion at ≈0.15 typically)
  // The caller maps level into widget-specific values.
  const base = s.baselineLevel;
  const tgt = reduction ? 0.1 : 0.95;

  // Baseline phase: hover around base.
  if (dayIdx < baselineLen) return base;

  // Maintenance phase: hold near final level.
  if (dayIdx >= maintenanceStart) {
    const finalLevel = base + (tgt - base) * s.learningGain;
    return finalLevel;
  }

  // Intervention phase — logistic ramp.
  const intervFrac = (dayIdx - baselineLen) / (maintenanceStart - baselineLen);
  let effFrac = intervFrac;
  if (spec.earlyMasterAtFrac !== undefined) {
    effFrac = Math.min(1, intervFrac / spec.earlyMasterAtFrac);
  }
  const k = 6;
  const sig = 1 / (1 + Math.exp(-k * (effFrac - 0.5)));
  let level = base + (tgt - base) * s.learningGain * sig;

  // Plateau cap (academic only — keep level below "criterion + small")
  if (!reduction && spec.plateauBelowTargetBy !== undefined) {
    const cap = 0.8 - spec.plateauBelowTargetBy;
    level = Math.min(level, cap + uniform(-0.03, 0.03));
  }

  // Mid-dip
  if (spec.midDip) {
    const { startFrac, endFrac, depth } = spec.midDip;
    if (intervFrac >= startFrac && intervFrac <= endFrac) {
      const within = (intervFrac - startFrac) / (endFrac - startFrac);
      const mag = 4 * within * (1 - within); // parabolic, max at midpoint
      level = reduction ? level + mag * depth : level - mag * depth;
    }
  }

  return level;
}

// Map abstract level [0,1] to widget-specific value object.
function valueForKind(
  kind: string,
  level: number,
  instanceId: string,
  scale: number,
  steps: number,
  intervalCount: number,
  abcFunction: AbcFunction,
  reduction: boolean,
): Record<string, unknown> {
  const setting = pick(SETTINGS);
  const valByInst: Record<string, unknown> = {};
  if (kind === "trial-by-trial") {
    const N = 10;
    const promptIfWrong = () => {
      const r = rand();
      if (r < 0.15) return "full_physical";
      if (r < 0.4) return "partial_physical";
      if (r < 0.7) return "model";
      if (r < 0.9) return "gestural";
      return "verbal";
    };
    const trials = Array.from({ length: N }, () => {
      const correct = bern(level);
      const response = correct ? "+" : bern(0.85) ? "-" : "NR";
      return correct ? { response } : { response, promptLevel: promptIfWrong() };
    });
    valByInst[instanceId] = { trials };
  } else if (kind === "frequency") {
    const count = Math.max(0, Math.round(gauss(level * scale, scale * 0.12)));
    valByInst[instanceId] = {
      setting,
      observationMinutes: 30,
      count,
    };
  } else if (kind === "duration") {
    const observationMinutes = 20;
    const totalSeconds = Math.max(
      0,
      Math.round(
        Math.min(observationMinutes, level * scale) * 60 * clamp(gauss(1, 0.07), 0.6, 1.2),
      ),
    );
    const episodes = splitIntoEpisodes(totalSeconds);
    valByInst[instanceId] = { setting, episodes };
  } else if (kind === "interval") {
    const N = intervalCount;
    const cells = Array.from({ length: N }, () => bern(level));
    valByInst[instanceId] = { setting, cells };
  } else if (kind === "task-analysis") {
    const supports = Array.from({ length: steps }, () => {
      const r = rand();
      if (r < level) return "independent";
      if (r < level + 0.1) return "verbal";
      if (r < level + 0.2) return "gestural";
      if (r < level + 0.35) return "model";
      return "physical";
    });
    valByInst[instanceId] = { supports };
  } else if (kind === "abc") {
    // Number of incidents: 0–4 keyed to level (more behavior → more incidents).
    const expected = reduction ? level * 4 : (1 - level) * 3;
    const k = Math.max(0, Math.round(gauss(expected, 1)));
    const favorites = ABC_CHAINS[abcFunction];
    const incidents = Array.from({ length: k }, () => {
      const useFavorite = bern(0.7);
      if (useFavorite) {
        const fav = pick(favorites);
        return {
          when: new Date(
            Date.now() - rand() * 6 * 60 * 60 * 1000,
          ).toISOString(),
          setting,
          antecedent: fav.antecedent,
          behavior: fav.behavior,
          consequence: fav.consequence,
          effect: fav.effect,
        };
      }
      return {
        when: new Date(
          Date.now() - rand() * 6 * 60 * 60 * 1000,
        ).toISOString(),
        setting,
        antecedent: pick(ABC_ALT_ANTECEDENTS),
        behavior: pick(ABC_ALT_BEHAVIORS),
        consequence: pick(ABC_ALT_CONSEQUENCES),
        effect: pick(ABC_ALT_EFFECTS),
      };
    });
    valByInst[instanceId] = { incidents };
  }
  return valByInst;
}

function splitIntoEpisodes(totalSeconds: number) {
  if (totalSeconds <= 0) return [];
  const n = 1 + Math.floor(rand() * 3);
  const baseStart = Date.now() - 60 * 60 * 1000;
  const segs: Array<{ startedAt: string; endedAt: string }> = [];
  let cursor = baseStart;
  let remaining = totalSeconds;
  for (let i = 0; i < n; i++) {
    const slice =
      i === n - 1
        ? remaining
        : Math.max(1, Math.floor(remaining * (0.3 + rand() * 0.4)));
    segs.push({
      startedAt: new Date(cursor).toISOString(),
      endedAt: new Date(cursor + slice * 1000).toISOString(),
    });
    cursor += (slice + 30) * 1000;
    remaining -= slice;
    if (remaining <= 0) break;
  }
  return segs;
}

// --- 10. Helpers ----------------------------------------------------------

function dayOfWeek(ms: number): number {
  return new Date(ms).getDay();
}
function pickHourInSchoolDay(): number {
  return 8 + Math.floor(rand() * 7);
}
function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
function scheduleForKind(kind: string): number[] {
  if (kind === "trial-by-trial") return [1, 3, 5];
  if (kind === "interval") return [1, 3, 5];
  if (kind === "task-analysis") return [1, 2, 3, 4, 5];
  if (kind === "frequency") return [1, 2, 3, 4, 5];
  if (kind === "duration") return [1, 3, 5];
  if (kind === "abc") return [1, 2, 3, 4, 5];
  return [1, 3, 5];
}

function smartName(spec: GoalSpec, firstName: string, iepEndDate: string, reduction: boolean): string {
  const criterionPhrase = reduction
    ? `no more than ${spec.criterionType === "count" ? `${spec.criterionTarget} instance${spec.criterionTarget === 1 ? "" : "s"} per day` : `${Math.round(spec.criterionTarget * 100)}% of intervals`}`
    : criterionToPhrase(spec);
  return `Given ${spec.stimulus}, ${firstName} will ${spec.behavior} with ${criterionPhrase} across 3 consecutive sessions by ${iepEndDate}.`;
}

function criterionToPhrase(spec: GoalSpec): string {
  switch (spec.criterionType) {
    case "percent":
      return `${Math.round(spec.criterionTarget * 100)}% accuracy`;
    case "count":
      return `at least ${spec.criterionTarget} per session`;
    case "minutes":
      return `${spec.criterionTarget} minutes of sustained engagement`;
    case "rate":
      return `at least ${spec.criterionTarget} per minute`;
    case "steps_independent":
      return `${spec.criterionTarget} of the steps independently`;
    default:
      return String(spec.criterionTarget);
  }
}

// --- 11. Main -------------------------------------------------------------

async function main() {
  console.log(`synth: students=${N_STUDENTS} days=${N_DAYS} seed=${SEED}`);

  const queries = await import("../src/lib/db/queries");
  createStudent = queries.createStudent;
  createTemplate = queries.createTemplate;
  createGoal = queries.createGoal;
  addPhase = queries.addPhase;
  createObserver = queries.createObserver;
  createResult = queries.createResult;
  markGoalStatus = queries.markGoalStatus;

  const observers = OBSERVER_BANK.map((o) => createObserver(o));

  // Templates: one per kind (with empty config so the goal name carries
  // the SMART text), plus one per task-analysis routine.
  const tplByKind: Record<string, { id: string; instanceId: string }> = {};
  const make = (kind: string, name: string, config: unknown) => {
    const instanceId = crypto.randomUUID();
    const t = createTemplate({
      name,
      items: [{ instanceId, kind, config }],
    });
    return { id: t.id, instanceId };
  };
  tplByKind["frequency"] = make("frequency", "Frequency tally", { targetBehavior: "" });
  tplByKind["duration"] = make("duration", "Duration recording", { targetBehavior: "" });
  tplByKind["interval"] = make("interval", "Interval recording (MTS)", {
    targetBehavior: "",
    method: "MTS",
    intervalCount: 10,
    observationMinutes: 10,
  });
  tplByKind["trial-by-trial"] = make("trial-by-trial", "Trial-by-trial probe", {
    goal: "",
    trialCount: 10,
    showPromptLevels: true,
  });
  tplByKind["abc"] = make("abc", "A-B-C recording", {});

  // Task analysis: one template per routine.
  const tplByRoutine: Record<string, { id: string; instanceId: string }> = {};
  for (const [routineName, steps] of Object.entries(TASK_ROUTINES)) {
    const instanceId = crypto.randomUUID();
    const t = createTemplate({
      name: routineName,
      items: [
        {
          instanceId,
          kind: "task-analysis",
          config: { goal: "", steps },
        },
      ],
    });
    tplByRoutine[routineName] = { id: t.id, instanceId };
  }

  // Example templates — composed from Tier-1 primitives. Visible in
  // /library so teachers can clone-to-start. Not wired to any goal.
  createTemplate({
    name: "Example · DBR daily rating",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "rating",
        config: {
          label: "On-task during reading block",
          min: 0,
          max: 10,
          step: 1,
          anchorLow: "Never",
          anchorMid: "About half",
          anchorHigh: "Always",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "choice",
        config: {
          label: "Setting",
          options: ["Classroom", "Small group", "Specials", "Lunch"],
          placeholder: "— Pick —",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "Anything notable?", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Oral Reading Fluency probe",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "stopwatch",
        config: { label: "Read-aloud time" },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "number",
        config: {
          label: "Words correct",
          unit: "WCPM",
          min: 0,
          max: null,
          step: 1,
          benchmark: 90,
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "number",
        config: {
          label: "Errors",
          unit: "per minute",
          min: 0,
          max: null,
          step: 1,
          benchmark: null,
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "choice",
        config: {
          label: "Passage difficulty",
          options: ["On grade", "One below", "One above"],
          placeholder: "— Pick —",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Handwriting rubric",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "rubric",
        config: {
          label: "Letter formation",
          levels: [
            { score: 1, name: "Emerging", description: "Letters not yet recognizable; size and orientation vary widely." },
            { score: 2, name: "Developing", description: "Some letters recognizable; size and spacing inconsistent." },
            { score: 3, name: "Proficient", description: "Letters formed correctly with consistent size and spacing." },
            { score: 4, name: "Mastered", description: "Letters formed automatically with good size, spacing, and slant." },
          ],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "rubric",
        config: {
          label: "Line use",
          levels: [
            { score: 1, name: "Emerging", description: "Writing rarely follows the line." },
            { score: 2, name: "Developing", description: "Writing follows the line for short stretches." },
            { score: 3, name: "Proficient", description: "Writing consistently sits on the line." },
            { score: 4, name: "Mastered", description: "Writing sits on the line with appropriate ascender/descender placement." },
          ],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Latency to seated (morning arrival)",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "latency",
        config: {
          label: "From bell ring to seated and ready",
          promptLabel: "Bell rang",
          responseLabel: "Seated and ready",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "choice",
        config: {
          label: "Support level",
          options: ["Independent", "Verbal cue", "Visual cue", "Adult escort"],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Vineland-style milestone check",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "mastery-row",
        config: {
          label: "Communication — daily living",
          items: [
            "Uses 'please' and 'thank you' without prompting",
            "Asks for help when needed",
            "Follows a 2-step direction",
            "Names own emotions accurately",
            "Engages in 3+ conversational turns",
          ],
          maxScore: 2,
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "date",
        config: { label: "Observation date", withTime: false },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Feelings thermometer (student self-rating)",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "thermometer",
        config: {
          label: "How are you feeling right now?",
          scale: 5,
          emoji: ["😌", "🙂", "😐", "😟", "😣"],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "What helped you feel that way?", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Zones of Regulation check-in",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "zone-picker",
        config: { label: "Which zone are you in?" },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "checklist",
        config: {
          label: "Tools that might help",
          options: [
            "Take 3 deep breaths",
            "Drink water",
            "Ask for a break",
            "Use fidget",
            "Talk to a trusted adult",
            "Move to a calmer space",
          ],
        },
      },
    ],
  });

  createTemplate({
    name: "Example · AAC modeled vs spontaneous",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "counter",
        config: { label: "Modeled responses", min: 0, max: null, step: 1 },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "counter",
        config: { label: "Spontaneous responses", min: 0, max: null, step: 1 },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "choice",
        config: {
          label: "Primary modality",
          options: ["Picture exchange", "Speech-generating device", "Sign", "Vocal approximation"],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "prompt-level",
        config: { label: "Most-used prompt level", hierarchy: "5-letter" },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Articulation probe",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "choice",
        config: {
          label: "Target sound",
          options: ["/s/", "/r/", "/l/", "/th/", "/sh/", "/ch/", "Other"],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "number",
        config: {
          label: "Correct productions",
          unit: "of 20",
          min: 0,
          max: 20,
          step: 1,
          benchmark: 16,
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Notes", placeholder: "", rows: 2 },
      },
    ],
  });

  createTemplate({
    name: "Example · Function-of-behavior screening (FAST-style)",
    items: [
      {
        instanceId: crypto.randomUUID(),
        kind: "rating",
        config: {
          label: "Attention-seeking — behavior occurs when adult attention is low",
          min: 0,
          max: 6,
          step: 1,
          anchorLow: "Never",
          anchorMid: "Sometimes",
          anchorHigh: "Always",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "rating",
        config: {
          label: "Escape — behavior occurs when a demand is presented",
          min: 0,
          max: 6,
          step: 1,
          anchorLow: "Never",
          anchorMid: "Sometimes",
          anchorHigh: "Always",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "rating",
        config: {
          label: "Tangible — behavior occurs when a preferred item is removed",
          min: 0,
          max: 6,
          step: 1,
          anchorLow: "Never",
          anchorMid: "Sometimes",
          anchorHigh: "Always",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "rating",
        config: {
          label: "Sensory — behavior occurs alone, without social input",
          min: 0,
          max: 6,
          step: 1,
          anchorLow: "Never",
          anchorMid: "Sometimes",
          anchorHigh: "Always",
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "checklist",
        config: {
          label: "Settings where the behavior occurs",
          options: [
            "Classroom",
            "Hallway",
            "Lunch",
            "Recess",
            "Specials",
            "Bathroom",
            "Bus / arrival",
          ],
        },
      },
      {
        instanceId: crypto.randomUUID(),
        kind: "text-note",
        config: { label: "Hypothesized function", placeholder: "", rows: 3 },
      },
    ],
  });

  // Report templates — three seeds (goal-trajectory one-pager,
  // IEP progress, parent summary). Loaded via DB-backed registry so
  // the builder can clone / edit / duplicate them.
  const reportSeeds = await import("../src/lib/reports/templates");
  for (const tpl of reportSeeds.SEED_REPORT_TEMPLATES) {
    queries.upsertReportTemplate(tpl);
  }

  // Class-wide gap days + holiday week.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startMs = today.getTime() - (N_DAYS - 1) * 24 * 60 * 60 * 1000;
  const iepStart = isoDate(startMs);
  const iepEnd = isoDate(today.getTime() + 120 * 24 * 60 * 60 * 1000);

  const allDayIdxs = Array.from({ length: N_DAYS }, (_, i) => i);
  const schoolDays = allDayIdxs.filter((i) => {
    const dow = dayOfWeek(startMs + i * 24 * 60 * 60 * 1000);
    return dow >= 1 && dow <= 5;
  });
  // Class-wide gap days: 4 random non-contiguous + a 5-school-day "holiday week".
  const classGapDayIdxs = new Set<number>();
  for (let i = 0; i < 4; i++) {
    classGapDayIdxs.add(schoolDays[Math.floor(rand() * schoolDays.length)]!);
  }
  const holidayStart =
    schoolDays[Math.floor(schoolDays.length * (0.4 + rand() * 0.2))]!;
  let added = 0;
  for (const idx of schoolDays) {
    if (idx >= holidayStart && added < 5) {
      classGapDayIdxs.add(idx);
      added++;
    }
  }

  // Students.
  const students: StudentProfile[] = [];
  for (let i = 0; i < N_STUDENTS; i++) {
    const archetype = ARCHETYPE_PLAN[i % ARCHETYPE_PLAN.length]!;
    const spec = ARCHETYPES[archetype];
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const lastName = LAST_NAMES[i % LAST_NAMES.length]!;
    const grade = pick(GRADES);
    const dob = randomDob(grade);
    const row = createStudent({
      firstName,
      lastName,
      dateOfBirth: dob,
      grade,
      notes: archetypeStudentNote(archetype),
    });
    students.push({
      id: row.id,
      archetype,
      firstName,
      lastName,
      baselineLevel: uniform(spec.baselineLevel[0], spec.baselineLevel[1]),
      learningGain: uniform(spec.learningGain[0], spec.learningGain[1]),
      noiseSigma: uniform(spec.noiseSigma[0], spec.noiseSigma[1]),
      attendance: uniform(spec.attendance[0], spec.attendance[1]),
      abcFunction: pick(["escape", "attention", "tangible", "sensory"]),
    });
  }

  // Generate goals + captures.
  let resultCount = 0;
  let goalCount = 0;
  let metCount = 0;
  let discontinuedCount = 0;
  let reductionCount = 0;

  for (const s of students) {
    const goals = chooseGoalsFor(s);
    for (const { spec, isReduction, archDiscontinue } of goals) {
      // Pick template
      const tpl =
        spec.kind === "task-analysis"
          ? tplByRoutine[spec.taskRoutine!]!
          : tplByKind[spec.kind]!;

      const stepCount = spec.taskRoutine
        ? TASK_ROUTINES[spec.taskRoutine]!.length
        : 0;
      const intervalCount = 10;

      const goalRow = createGoal({
        studentId: s.id,
        templateId: tpl.id,
        name: smartName(spec, s.firstName, iepEnd, isReduction),
        nickname: spec.nickname,
        criterionType: spec.criterionType,
        criterionTarget: spec.criterionTarget,
        baselineMean: computeBaselineMean(s, spec, isReduction),
        chartFloor: spec.chartFloor ?? null,
        chartCeiling: spec.chartCeiling ?? null,
        iepStartDate: iepStart,
        iepEndDate: iepEnd,
      });
      goalCount++;
      if (isReduction) reductionCount++;

      // Phases.
      addPhase({
        goalId: goalRow.id,
        name: "Baseline",
        startedOn: iepStart,
      });
      const interventionStartIdx = Math.max(7, Math.floor(N_DAYS * 0.12));
      addPhase({
        goalId: goalRow.id,
        name: "Intervention",
        startedOn: isoDate(startMs + interventionStartIdx * 24 * 60 * 60 * 1000),
      });
      // 1-2 mid-intervention adjustments (skip for archDiscontinue).
      if (!archDiscontinue) {
        const adjustmentPool = isReduction
          ? PHASE_NAMES_REDUCTION
          : PHASE_NAMES_ACADEMIC;
        const nAdjust = 1 + Math.floor(rand() * 2);
        const used = new Set<string>();
        const maintenanceStart = Math.floor(N_DAYS * 0.85);
        for (let i = 0; i < nAdjust; i++) {
          const idx =
            interventionStartIdx +
            Math.floor(
              rand() * (maintenanceStart - interventionStartIdx),
            );
          let name = pick(adjustmentPool);
          let safety = 0;
          while (used.has(name) && safety < 5) {
            name = pick(adjustmentPool);
            safety++;
          }
          used.add(name);
          addPhase({
            goalId: goalRow.id,
            name,
            startedOn: isoDate(startMs + idx * 24 * 60 * 60 * 1000),
          });
        }
      }
      if (!archDiscontinue) {
        addPhase({
          goalId: goalRow.id,
          name: "Maintenance",
          startedOn: isoDate(
            startMs + Math.floor(N_DAYS * 0.85) * 24 * 60 * 60 * 1000,
          ),
        });
      }

      // Captures.
      const schedule = scheduleForKind(spec.kind);
      const stopAtIdx = archDiscontinue
        ? interventionStartIdx + Math.floor((N_DAYS - interventionStartIdx) * 0.5)
        : N_DAYS;

      for (let i = 0; i < stopAtIdx; i++) {
        const dms = startMs + i * 24 * 60 * 60 * 1000;
        const dow = dayOfWeek(dms);
        if (!schedule.includes(dow)) continue;
        if (classGapDayIdxs.has(i)) continue;
        if (!bern(s.attendance)) continue;

        const baseLevel = levelAtDay(s, i, N_DAYS, isReduction);
        if (baseLevel === null) continue;
        const dowPenalty = dow === 1 ? -0.04 - rand() * 0.03 : dow === 2 ? -0.02 : 0;
        const noise = gauss(0, s.noiseSigma);
        const rawLevel = baseLevel + dowPenalty + noise;
        const level = clamp(rawLevel, 0.02, 0.98);

        const values = valueForKind(
          spec.kind,
          level,
          tpl.instanceId,
          spec.scale ?? 1,
          stepCount,
          intervalCount,
          s.abcFunction,
          isReduction,
        );

        // ~15% chance of a note (skip ABC, which has narrative built in).
        if (spec.kind !== "abc" && bern(0.15)) {
          const noteBank = NOTES[spec.kind] ?? [];
          if (noteBank.length > 0) {
            const noteText = pick(noteBank);
            const v = values[tpl.instanceId] as Record<string, unknown>;
            values[tpl.instanceId] = { ...v, notes: noteText };
          }
        }

        const observerName = pick(observers).name;
        const hour = pickHourInSchoolDay();
        const capturedAt = dms + hour * 60 * 60 * 1000;
        try {
          createResult({
            goalId: goalRow.id,
            values,
            capturedAt,
            capturedBy: observerName,
          });
          resultCount++;
        } catch (e) {
          console.error("createResult failed:", e);
        }
      }

      // Classify status post-hoc.
      if (archDiscontinue) {
        markGoalStatus(goalRow.id, "discontinued");
        discontinuedCount++;
      } else {
        // Pull last few captures via the queries layer to assess.
        const lastN = await getLastCaptureLevels(
          goalRow.id,
          spec,
          isReduction,
        );
        const required = 3;
        if (lastN.length >= required) {
          const hits = isReduction
            ? lastN.every((v) => v <= spec.criterionTarget)
            : lastN.every((v) => v >= spec.criterionTarget);
          if (hits) {
            markGoalStatus(goalRow.id, "met");
            metCount++;
          }
        }
      }
    }
  }

  console.log(
    `synth: ${students.length} students, ${goalCount} goals (${metCount} met, ${discontinuedCount} discontinued, ${reductionCount} reduction), ${resultCount} results`,
  );
}

function randomDob(grade: string) {
  const g = Number(grade);
  const ageMin = 5 + g;
  const ageDays = Math.floor(ageMin * 365.25 + rand() * 365.25);
  const d = new Date(Date.now() - ageDays * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function archetypeStudentNote(a: Archetype): string {
  switch (a) {
    case "fast-learner":
      return "Quick to generalize; benefits from acceleration once skill is acquired.";
    case "steady":
      return "Consistent participation; responds well to predictable routines.";
    case "plateaued":
      return "Acquired initial skill quickly but progress has slowed; team is considering a strategy change.";
    case "regressed-recovered":
      return "Mid-year setback after a scheduling change; back on trajectory.";
    case "late-starter":
      return "Joined the caseload mid-semester from out-of-district transfer.";
    case "recently-mastered":
      return "Recently met annual goal; preparing maintenance plan.";
    case "struggling":
      return "Slow progress across most areas; weekly team check-in scheduled.";
    case "behavior-reduction":
      return "BIP in place; ABC data collection ongoing.";
    default:
      return "";
  }
}

function chooseGoalsFor(s: StudentProfile): Array<{
  spec: GoalSpec;
  isReduction: boolean;
  archDiscontinue: boolean;
}> {
  // Goal mix: 3 academic-ish for most, plus 1 reduction for the
  // behavior-reduction archetype. ~8% of goals get archDiscontinue (no
  // captures past phase 2, status flipped to discontinued).
  const mix: GoalSpec[] = [];
  const taken = new Set<string>();
  const pickFromBank = (filter: (g: GoalSpec) => boolean) => {
    const pool = GOAL_BANK.filter(filter).filter(
      (g) => !taken.has(`${g.kind}::${g.stimulus}`),
    );
    if (pool.length === 0) return null;
    const choice = pool[Math.floor(rand() * pool.length)]!;
    taken.add(`${choice.kind}::${choice.stimulus}`);
    return choice;
  };
  // Ensure goal-kind diversity per student. ABC is reduction-only (it
  // belongs to behavior-reduction archetype students via REDUCTION_BANK).
  const kinds = ["trial-by-trial", "interval", "frequency", "duration", "task-analysis"];
  // Take 3 distinct kinds.
  const shuffled = kinds.slice().sort(() => rand() - 0.5);
  for (const kind of shuffled.slice(0, 3)) {
    const g = pickFromBank((x) => x.kind === kind);
    if (g) mix.push(g);
  }
  const out: Array<{
    spec: GoalSpec;
    isReduction: boolean;
    archDiscontinue: boolean;
  }> = mix.map((spec) => ({
    spec,
    isReduction: false,
    archDiscontinue: bern(0.08),
  }));

  if (s.archetype === "behavior-reduction") {
    const reductionSpec = REDUCTION_BANK[Math.floor(rand() * REDUCTION_BANK.length)]!;
    out.push({ spec: reductionSpec, isReduction: true, archDiscontinue: false });
  }

  return out;
}

function computeBaselineMean(
  s: StudentProfile,
  spec: GoalSpec,
  reduction: boolean,
): number | null {
  if (spec.criterionType === "percent") {
    return reduction ? s.baselineLevel : Math.max(0, s.baselineLevel);
  }
  if (spec.criterionType === "count" && spec.scale) {
    return reduction
      ? Math.round(s.baselineLevel * spec.scale)
      : Math.round(s.baselineLevel * spec.scale);
  }
  if (spec.criterionType === "minutes" && spec.scale) {
    return Math.round(s.baselineLevel * spec.scale);
  }
  if (spec.criterionType === "steps_independent" && spec.taskRoutine) {
    const stepN = TASK_ROUTINES[spec.taskRoutine]!.length;
    return Math.round(s.baselineLevel * stepN);
  }
  return null;
}

// Read recent results for a goal directly via queries.
async function getLastCaptureLevels(
  goalId: string,
  spec: GoalSpec,
  reduction: boolean,
): Promise<number[]> {
  const queries = await import("../src/lib/db/queries");
  const score = await import("../src/lib/score");
  const tplId = queries.getGoal(goalId)!.templateId;
  const tpl = queries.getTemplate(tplId)!;
  const results = queries.listResults({ goalId });
  // listResults is desc by capturedAt; take last 3 by capturedAt asc.
  const recent = results.slice(0, 3);
  void reduction;
  return recent
    .map((r) => score.scoreResult(r.values, tpl.items, spec.criterionType))
    .filter((v): v is number => v !== null);
}

function parseFlags(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of args) {
    if (!a.startsWith("--")) continue;
    const [k, v] = a.replace(/^--/, "").split("=");
    if (k) out[k] = v ?? "true";
  }
  return out;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
