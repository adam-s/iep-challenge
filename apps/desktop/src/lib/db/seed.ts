import { sqlite, db } from "./client";
import { assessmentTemplates, students } from "./schema";
import type { TemplateItem } from "@iep/widgets";

const SEED_STUDENTS = [
  {
    id: "s_jane",
    firstName: "Jane",
    lastName: "Doe",
    dateOfBirth: "2014-04-12",
    grade: "5",
    notes: "Reading interventions twice weekly.",
  },
  {
    id: "s_marcus",
    firstName: "Marcus",
    lastName: "Torres",
    dateOfBirth: "2012-09-03",
    grade: "7",
    notes: "Math accommodations; extended time on assessments.",
  },
  {
    id: "s_alex",
    firstName: "Alex",
    lastName: "Reyes",
    dateOfBirth: "2015-01-22",
    grade: "4",
    notes: "",
  },
  {
    id: "s_priya",
    firstName: "Priya",
    lastName: "Sharma",
    dateOfBirth: "2013-11-08",
    grade: "6",
    notes: "ELL support; speech-language services.",
  },
  {
    id: "s_noah",
    firstName: "Noah",
    lastName: "Kim",
    dateOfBirth: "2016-07-19",
    grade: "3",
    notes: "",
  },
];

const SEED_TEMPLATES: Array<{ id: string; name: string; items: TemplateItem[] }> = [
  {
    id: "t_frequency",
    name: "Frequency count",
    items: [
      {
        instanceId: "i1",
        kind: "counter",
        config: { label: "Count", min: 0, max: null, step: 1 },
      },
      {
        instanceId: "i2",
        kind: "text-note",
        config: { label: "Setting / context", placeholder: "Where, when, with whom", rows: 2 },
      },
    ],
  },
  {
    id: "t_fluency",
    name: "Reading fluency probe",
    items: [
      {
        instanceId: "i1",
        kind: "stopwatch",
        config: { label: "Read-aloud time" },
      },
      {
        instanceId: "i2",
        kind: "counter",
        config: { label: "Errors", min: 0, max: null, step: 1 },
      },
      {
        instanceId: "i3",
        kind: "text-note",
        config: { label: "Passage / notes", placeholder: "Title and observations", rows: 3 },
      },
    ],
  },
];

function main() {
  const existing = db.select().from(students).all();
  const now = Date.now();
  if (existing.length === 0) {
    const insertStudent = sqlite.transaction((rows: typeof SEED_STUDENTS) => {
      for (const r of rows) {
        db.insert(students)
          .values({ ...r, createdAt: now, updatedAt: now })
          .run();
      }
    });
    insertStudent(SEED_STUDENTS);
    console.log(`seeded ${SEED_STUDENTS.length} students`);
  } else {
    console.log(`db already has ${existing.length} students — skipping student seed`);
  }

  const existingTemplates = db.select().from(assessmentTemplates).all();
  if (existingTemplates.length === 0) {
    const insertTemplates = sqlite.transaction((rows: typeof SEED_TEMPLATES) => {
      for (const r of rows) {
        db.insert(assessmentTemplates)
          .values({
            id: r.id,
            name: r.name,
            ownerId: null,
            itemsJson: JSON.stringify(r.items),
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
    });
    insertTemplates(SEED_TEMPLATES);
    console.log(`seeded ${SEED_TEMPLATES.length} templates`);
  } else {
    console.log(
      `db already has ${existingTemplates.length} templates — skipping template seed`,
    );
  }
}

main();
