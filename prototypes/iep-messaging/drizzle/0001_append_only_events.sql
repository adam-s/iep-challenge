-- Make domain_events append-only at the database level. UPDATE and DELETE on
-- this table are rejected with a SQLSTATE so application code can't bypass
-- the FERPA §99.32(a)(3) "retain for the life of the record" requirement.
--
-- Inserts are unaffected. Truncates are intentionally NOT blocked so that
-- `db:reset` and tests can wipe the table for a clean slate.

CREATE OR REPLACE FUNCTION reject_event_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = 'restrict_violation',
    MESSAGE = 'domain_events is append-only — cannot ' || lower(TG_OP) ||
              ' (FERPA §99.32(a)(3) retention requirement)',
    HINT = 'Append a tombstone or reversal event instead of mutating history.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER domain_events_no_update
BEFORE UPDATE ON domain_events
FOR EACH ROW EXECUTE FUNCTION reject_event_mutation();

CREATE TRIGGER domain_events_no_delete
BEFORE DELETE ON domain_events
FOR EACH ROW EXECUTE FUNCTION reject_event_mutation();
