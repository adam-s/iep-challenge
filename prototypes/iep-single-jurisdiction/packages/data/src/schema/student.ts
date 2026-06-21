import { date, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { schools } from "./school";

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  givenName: text("given_name").notNull(),
  familyName: text("family_name").notNull(),
  dob: date("dob"),
  grade: text("grade"),
  schoolId: uuid("school_id").references(() => schools.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
