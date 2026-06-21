-- TimescaleDB Stage 2 infrastructure: continuous aggregate + compression.
--
-- Three idempotent statements. All safe to re-run.
--
-- 1. Continuous aggregate: goal_weekly_progress
--    Bucketed weekly per goal; three measures (count, mean of result_value,
--    mean of trial ratio). WITH NO DATA so the migration is fast; the
--    refresh policy backfills.
--
--    Note: continuous aggregates cannot be created inside an explicit
--    transaction block, but drizzle-kit's migrator runs each .sql file
--    as a single statement-level apply — so this works as-is.
--
-- 2. Refresh policy: 12-week look-back covers a school quarter; 1-hour
--    cadence is plenty for a trend-line read pattern.
--
-- 3. Compression policy: compress chunks older than 30 days, ordered by
--    captured_at DESC and segmented by goal_id (the most common filter).
--    No retention/drop policy yet — IDEA / FERPA mandate 3-year retention.

CREATE MATERIALIZED VIEW IF NOT EXISTS goal_weekly_progress
WITH (timescaledb.continuous) AS
SELECT
  goal_id,
  time_bucket(INTERVAL '1 week', captured_at) AS week,
  count(*) AS log_count,
  avg(result_value)
    FILTER (WHERE result_value IS NOT NULL) AS mean_value,
  avg(result_trials_correct::numeric / nullif(result_trials_total, 0))
    FILTER (WHERE result_trials_total IS NOT NULL) AS mean_trial_ratio
FROM interactions
GROUP BY goal_id, week
WITH NO DATA;

SELECT add_continuous_aggregate_policy(
  'goal_weekly_progress',
  start_offset      => INTERVAL '12 weeks',
  end_offset        => INTERVAL '1 hour',
  schedule_interval => INTERVAL '1 hour',
  if_not_exists     => TRUE
);

ALTER TABLE interactions SET (
  timescaledb.compress,
  timescaledb.compress_orderby   = 'captured_at DESC',
  timescaledb.compress_segmentby = 'goal_id'
);

SELECT add_compression_policy(
  'interactions',
  INTERVAL '30 days',
  if_not_exists => TRUE
);
