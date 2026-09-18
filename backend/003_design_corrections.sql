-- Design corrections before any pilot. Apply after 002_pilot_hardening.sql.
-- A send key belongs to a reservation, not every append-only status event.
ALTER TABLE send_events DROP CONSTRAINT send_events_idempotency_key_key;
CREATE TABLE send_reservations (
 idempotency_key text PRIMARY KEY,
 athlete_id uuid NOT NULL REFERENCES athletes(id),
 decision_id uuid NOT NULL REFERENCES decision_events(id),
 leased_until timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE send_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE send_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY reservation_self ON send_reservations USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);
CREATE INDEX send_event_stream ON send_events(idempotency_key,event_at,id);

-- Bind authentic provider accounts to an athlete; never trust athlete IDs in
-- a webhook body. Store only opaque provider subject IDs; tokens live in vault.
CREATE TABLE provider_bindings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 athlete_id uuid NOT NULL REFERENCES athletes(id),
 provider text NOT NULL,
 provider_subject text NOT NULL,
 consent_event_id uuid NOT NULL REFERENCES consent_events(id),
 connected_at timestamptz NOT NULL DEFAULT now(),
 disconnected_at timestamptz,
 UNIQUE(provider,provider_subject)
);
ALTER TABLE provider_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_bindings FORCE ROW LEVEL SECURITY;
CREATE POLICY binding_self ON provider_bindings USING (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid) WITH CHECK (athlete_id = nullif(current_setting('app.athlete_id',true),'')::uuid);

-- Composite references prevent within-row tenant mismatches even where FK
-- checks bypass RLS.
ALTER TABLE consent_events ADD CONSTRAINT consent_id_athlete_unique UNIQUE(id,athlete_id);
ALTER TABLE planned_sessions ADD CONSTRAINT session_id_athlete_unique UNIQUE(id,athlete_id);
ALTER TABLE decision_events ADD CONSTRAINT decision_id_athlete_unique UNIQUE(id,athlete_id);
ALTER TABLE metric_observations ADD CONSTRAINT observation_consent_same_athlete FOREIGN KEY(consent_event_id,athlete_id) REFERENCES consent_events(id,athlete_id);
ALTER TABLE decision_events ADD CONSTRAINT decision_session_same_athlete FOREIGN KEY(session_id,athlete_id) REFERENCES planned_sessions(id,athlete_id);
ALTER TABLE send_events ADD CONSTRAINT send_decision_same_athlete FOREIGN KEY(decision_id,athlete_id) REFERENCES decision_events(id,athlete_id);
ALTER TABLE send_events ADD CONSTRAINT send_consent_same_athlete FOREIGN KEY(consent_event_id,athlete_id) REFERENCES consent_events(id,athlete_id);
ALTER TABLE send_reservations ADD CONSTRAINT reservation_decision_same_athlete FOREIGN KEY(decision_id,athlete_id) REFERENCES decision_events(id,athlete_id);
ALTER TABLE provider_bindings ADD CONSTRAINT binding_consent_same_athlete FOREIGN KEY(consent_event_id,athlete_id) REFERENCES consent_events(id,athlete_id);
ALTER TABLE metric_observations DROP CONSTRAINT metric_observations_provider_provider_event_id_metric_key;
ALTER TABLE metric_observations ADD CONSTRAINT observation_event_unique UNIQUE(athlete_id,provider,provider_event_id,metric);

-- Consent sequence uses immutable server receipt ordering. Event evidence is
-- unique by event ID, not policy/evidence reference, allowing re-grant.
ALTER TABLE consent_events DROP CONSTRAINT consent_events_athlete_id_kind_evidence_ref_key;
CREATE INDEX consent_recorded_latest ON consent_events(athlete_id,kind,recorded_at DESC,id DESC);
ALTER TABLE reply_events ADD COLUMN resulting_consent_event_id uuid REFERENCES consent_events(id);
ALTER TABLE reply_events ADD CONSTRAINT reply_consent_same_athlete FOREIGN KEY(resulting_consent_event_id,athlete_id) REFERENCES consent_events(id,athlete_id);

-- Deletion requires a separately controlled NOLOGIN role, never runtime.
-- DBA must grant it only to an audited retention job and delete dependencies
-- in one transaction after revoking tokens and disabling outbound sends.
CREATE ROLE recovery_retention NOLOGIN;
CREATE OR REPLACE FUNCTION reject_event_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'DELETE' AND pg_has_role(current_user,'recovery_retention','member') THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'append-only event ledger';
END $$;
