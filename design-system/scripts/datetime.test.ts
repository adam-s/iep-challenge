// FORMS gate for the Timestamp element — locks the datetime conventions so they
// can't silently drift. Run: `npx tsx scripts/datetime.test.ts` (wired into the
// gate suite). NOW is pinned to Thu May 28 2026.
import { formatTime, formatDate, formatDateTime, formatRelative } from "../lib/datetime";

let failed = 0;
function eq(actual: string, expected: string, label: string) {
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${label.padEnd(34)} ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`);
}

// formatTime — lowercase am/pm, no leading-zero hour, 2-digit minute
eq(formatTime("2026-06-04T14:00"), "2:00 pm", "time pm");
eq(formatTime("2026-06-04T09:05"), "9:05 am", "time am, 2-digit min");
eq(formatTime("2026-06-04T00:00"), "12:00 am", "time midnight");
eq(formatTime("2026-06-04T12:00"), "12:00 pm", "time noon");

// formatDate — auto year-elision, precision, weekday
eq(formatDate("2026-05-19"), "May 19", "date in-year (no year)");
eq(formatDate("2025-09-04"), "September 4, 2025", "date cross-year (year shown)");
eq(formatDate("2026-05-19", { year: "always" }), "May 19, 2026", "date year=always");
eq(formatDate("2026-05-01", { precision: "month" }), "May 2026", "date precision=month");
eq(formatDate("2026-05-14", { weekday: true }), "Thu, May 14", "date with weekday");

// formatDateTime — composed with the middot
eq(formatDateTime("2026-06-12T14:30"), "June 12 · 2:30 pm", "datetime");
eq(formatDateTime("2026-05-18T09:05", { weekday: true }), "Mon, May 18 · 9:05 am", "datetime w/ weekday");

// formatRelative — one grammar
eq(formatRelative("2026-05-28"), "today", "relative today");
eq(formatRelative("2026-05-29"), "tomorrow", "relative tomorrow");
eq(formatRelative("2026-05-27"), "yesterday", "relative yesterday");
eq(formatRelative("2026-06-02"), "in 5 days", "relative in N days");
eq(formatRelative("2026-05-25"), "3 days ago", "relative N days ago");
eq(formatRelative("2026-06-12"), "in 2 weeks", "relative in N weeks");
eq(formatRelative("2026-05-14"), "2 weeks ago", "relative N weeks ago");

if (failed) {
  console.log(`\n✗ DATETIME FORMS FAILED — ${failed} case(s)`);
  process.exit(1);
}
console.log("\n✓ DATETIME FORMS PASSED");
