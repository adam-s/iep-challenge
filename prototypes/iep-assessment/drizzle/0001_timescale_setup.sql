-- TimescaleDB setup for the iep-assessment app.
--
-- The interactions table is the per-session assessment-event log: thousands
-- of rows per student per year, queried as "last N for student", "trend over
-- time for goal", and (post-v0) weekly aggregates per goal. Hypertable
-- partitioning on captured_at gives us the right read shape for those
-- queries and the right write shape for the steady high-cardinality insert
-- traffic from the capture flow.
--
-- The timescale/timescaledb-ha:pg17 image preloads the extension at start,
-- but `CREATE EXTENSION IF NOT EXISTS` is the correct guard for first-run
-- environments (e.g., a fresh contributor running `npm run db:reset`).
--
-- Idempotent: re-running this file is a no-op (`IF NOT EXISTS`,
-- `if_not_exists => TRUE`).

CREATE EXTENSION IF NOT EXISTS timescaledb;

SELECT create_hypertable(
  'interactions',
  'captured_at',
  if_not_exists => TRUE,
  migrate_data  => TRUE
);
