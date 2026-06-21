#!/usr/bin/env node
// Snapshot the Texas PDF fill engine against synthetic fixture data.
// Pattern matches scripts/snapshot-capture.mjs — writes outputs under
// .snapshots/texas-pdf/<label>/<form>.pdf and prints a one-line summary
// per form. Use it to calibrate coords without spinning up the dev server
// or hitting the database.
//
// Usage:
//   node scripts/snapshot-texas-pdf.mjs --label=initial
//   open .snapshots/texas-pdf/initial/trial-by-trial.pdf

// Run with: npx tsx scripts/snapshot-texas-pdf.mjs --label=initial
// (tsx handles the .ts imports below; .mjs just gives us top-level await.)
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
process.chdir(root); // fill engine reads templates from process.cwd()/public/forms/texas

const arg = process.argv.find((a) => a.startsWith("--label="));
const label = arg ? arg.slice(8) : new Date().toISOString().slice(0, 10);
const outDir = resolve(root, ".snapshots", "texas-pdf", label);
await mkdir(outDir, { recursive: true });

const { fillTexasForm } = await import("../src/lib/pdf/fill-texas-form.ts");
const { toTexasRow } = await import("../src/lib/texas-export.ts");

// ── Synthetic interactions per measurement type ─────────────────────────────
const stableProvider = "Ms. Garcia";
const stableStudent = "Sample Student";

function interaction(overrides) {
  return {
    capturedAt: "2026-04-15T09:30:00.000Z",
    setting: "small group, math",
    promptLevel: "verbal",
    resultValue: null,
    resultTrialsCorrect: null,
    resultTrialsTotal: null,
    durationMinutes: 15,
    groupSize: 4,
    notes: "On track; needed two repeats for items 4-5.",
    metadata: {},
    studentDisplay: stableStudent,
    providerDisplay: stableProvider,
    ...overrides,
  };
}

const fixtures = [
  {
    template: "trial-by-trial",
    rows: [
      // Three sessions for the same goal
      ...[0, 7, 14].map((daysBack) =>
        toTexasRow(
          interaction({
            capturedAt: new Date(Date.parse("2026-04-15") - daysBack * 86400000).toISOString(),
            resultTrialsCorrect: 8 - Math.floor(daysBack / 3),
            resultTrialsTotal: 10,
            metadata: {
              trials: Array.from({ length: 10 }, (_, i) => ({
                correct: i < 8 - Math.floor(daysBack / 3),
              })),
            },
          }),
          {
            statement: "Given a 10-item single-digit addition probe, student will solve with 80% accuracy.",
            domain: "academic",
            measurementType: "trial",
          },
          { texas: "strict" },
        ),
      ),
    ],
    header: {
      goalStatement: "Given a 10-item single-digit addition probe, student will solve with 80% accuracy.",
    },
  },
  {
    template: "frequency",
    rows: [
      ...Array.from({ length: 4 }, (_, i) =>
        toTexasRow(
          interaction({
            capturedAt: new Date(Date.parse("2026-04-15") - i * 86400000).toISOString(),
            durationMinutes: 30,
            resultValue: String(5 + i),
          }),
          {
            statement: "Reduces blurting out during whole-group instruction.",
            domain: "behavior",
            measurementType: "frequency",
          },
          { texas: "strict" },
        ),
      ),
    ],
    header: { targetBehavior: "Reduces blurting out during whole-group instruction." },
  },
  {
    template: "duration",
    rows: [
      ...Array.from({ length: 5 }, (_, i) =>
        toTexasRow(
          interaction({
            capturedAt: new Date(Date.parse("2026-04-15") - i * 86400000).toISOString(),
            resultValue: String(180 + i * 30),
            metadata: {
              intervals: [
                {
                  startedAt: new Date(Date.parse("2026-04-15") - i * 86400000 + 9 * 3600000).toISOString(),
                  endedAt: new Date(Date.parse("2026-04-15") - i * 86400000 + 9 * 3600000 + (180 + i * 30) * 1000).toISOString(),
                },
              ],
            },
          }),
          {
            statement: "Sustained on-task engagement during silent reading.",
            domain: "behavior",
            measurementType: "duration",
          },
          { texas: "strict" },
        ),
      ),
    ],
    header: { targetBehavior: "Sustained on-task engagement during silent reading." },
  },
  {
    template: "interval",
    rows: [
      ...Array.from({ length: 3 }, (_, i) =>
        toTexasRow(
          interaction({
            capturedAt: new Date(Date.parse("2026-04-15") - i * 86400000).toISOString(),
            resultTrialsCorrect: 7 - i,
            resultTrialsTotal: 10,
            metadata: {
              intervalRecording: {
                method: "PI",
                intervalCount: 10,
                observationLengthMin: 20,
                cells: Array.from({ length: 10 }, (_, j) => ({ index: j + 1, observed: j < 7 - i })),
              },
            },
          }),
          {
            statement: "Demonstrates self-regulation behaviors during transitions.",
            domain: "behavior",
            measurementType: "interval",
          },
          { texas: "strict" },
        ),
      ),
    ],
    header: { targetBehavior: "Demonstrates self-regulation behaviors during transitions." },
  },
  {
    template: "task-analysis",
    rows: [
      toTexasRow(
        interaction({
          resultValue: "3",
          metadata: {
            steps: [
              { name: "Get backpack from cubby", promptLevel: "independent" },
              { name: "Open backpack zipper", promptLevel: "independent" },
              { name: "Take out lunch box", promptLevel: "verbal" },
              { name: "Place lunch box on desk", promptLevel: "gestural" },
              { name: "Take out folder", promptLevel: "model" },
              { name: "Hand folder to teacher", promptLevel: "verbal" },
              { name: "Hang up backpack on hook", promptLevel: "partial_physical" },
              { name: "Sit at desk and wait", promptLevel: "independent" },
            ],
          },
        }),
        {
          statement: "Independently completes morning arrival routine.",
          domain: "adaptive",
          measurementType: "rubric",
        },
        { texas: "strict" },
      ),
    ],
    header: { goalStatement: "Independently completes morning arrival routine." },
  },
  {
    template: "abc",
    rows: [
      ...Array.from({ length: 4 }, (_, i) =>
        toTexasRow(
          interaction({
            capturedAt: new Date(Date.parse("2026-04-15") - i * 86400000).toISOString(),
            metadata: {
              abc: {
                antecedent: "Teacher gave a non-preferred task with a 3-step direction.",
                behavior: "Pushed materials off desk and put head down.",
                consequence: "Provided break card and reduced demand to 1 step.",
                effect: "Behavior decreased; engagement returned within 4 minutes.",
              },
            },
          }),
          {
            statement: "Reduces task-avoidance behaviors during academic demands.",
            domain: "behavior",
            measurementType: "frequency",
          },
          { texas: "strict" },
        ),
      ),
    ],
    header: {},
  },
];

const summary = [];
for (const fx of fixtures) {
  const t0 = Date.now();
  const bytes = await fillTexasForm({ template: fx.template, rows: fx.rows, header: fx.header });
  const file = resolve(outDir, `${fx.template}.pdf`);
  await writeFile(file, bytes);
  const ms = Date.now() - t0;
  summary.push({ form: fx.template, rows: fx.rows.length, kb: Math.round(bytes.length / 1024), ms });
}

console.log(`\nSnapshot label: ${label}`);
console.log(`Output dir:     ${outDir}\n`);
console.table(summary);
