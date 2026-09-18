-- Apply after schema.sql. Future pilot only; requires DBA review.
-- Abstain is explicit when inputs cannot support a training recommendation.
ALTER TABLE decision_events DROP CONSTRAINT decision_events_action_check;
ALTER TABLE decision_events ADD CONSTRAINT decision_events_action_check CHECK(action IN ('proceed','modify','replace','rest','abstain'));
-- Snapshot is encrypted by the application with a separately managed key.
-- No raw values or free-form reply text in trace codes or logs.
ALTER TABLE decision_events ADD COLUMN input_ciphertext bytea;
ALTER TABLE decision_events ADD COLUMN input_key_ref text;
ALTER TABLE decision_events ADD CONSTRAINT input_cipher_pair CHECK((input_ciphertext IS NULL) = (input_key_ref IS NULL));
COMMENT ON COLUMN decision_events.input_ciphertext IS 'Frozen normalized decision input, application-encrypted; retention controlled.';

-- Tenant isolation: roles must SET LOCAL app.athlete_id inside each transaction.
-- FORCE applies policies to table owners; service roles must not have BYPASSRLS.
ALTER TABLE athletes ENABLE ROW LEVEL SECURITY;
ALTER TABLE athletes FORCE ROW LEVEL SECURITY;
CREATE POLICY athlete_self ON athletes USING (id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_events FORCE ROW LEVEL SECURITY;
CREATE POLICY consent_self ON consent_events USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE planned_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE planned_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY session_self ON planned_sessions USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE metric_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE metric_observations FORCE ROW LEVEL SECURITY;
CREATE POLICY observation_self ON metric_observations USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE decision_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE decision_events FORCE ROW LEVEL SECURITY;
CREATE POLICY decision_self ON decision_events USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE send_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE send_events FORCE ROW LEVEL SECURITY;
CREATE POLICY send_self ON send_events USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
ALTER TABLE reply_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE reply_events FORCE ROW LEVEL SECURITY;
CREATE POLICY reply_self ON reply_events USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);

-- Governed deletion is deliberately not granted to the runtime role. A separate
-- privileged retention job must first revoke provider tokens and stop sends,
-- then delete child records and athlete identity in one audited transaction.
-- The append-only triggers require that job to explicitly disable triggers;
-- this is a documented exception, not a normal application operation.
