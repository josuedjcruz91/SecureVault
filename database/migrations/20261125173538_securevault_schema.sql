CREATE ROLE securevault_app NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 20;
ALTER ROLE securevault_app SET search_path = pg_catalog;
GRANT CONNECT ON DATABASE postgres TO securevault_app;

CREATE SCHEMA securevault;
REVOKE ALL ON SCHEMA securevault FROM PUBLIC;
GRANT USAGE ON SCHEMA securevault TO securevault_app;

CREATE TABLE securevault.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100 AND name = btrim(name)),
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 254 AND email = lower(btrim(email))),
  password_hash text NOT NULL CHECK (password_hash LIKE '$argon2id$%' AND char_length(password_hash) <= 512),
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  phone_encrypted bytea CHECK (octet_length(phone_encrypted) BETWEEN 30 AND 128),
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 1000),
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now() CHECK (updated_at >= created_at)
);

CREATE TABLE securevault.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES securevault.users(id) ON DELETE CASCADE,
  title_encrypted bytea NOT NULL CHECK (octet_length(title_encrypted) BETWEEN 30 AND 669),
  body_encrypted bytea NOT NULL CHECK (octet_length(body_encrypted) BETWEEN 29 AND 80029),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now() CHECK (updated_at >= created_at)
);
CREATE INDEX notes_owner_recent_idx ON securevault.notes (owner_id, updated_at DESC, id DESC);

CREATE TABLE securevault.sessions (
  digest bytea PRIMARY KEY CHECK (octet_length(digest) = 32),
  user_id uuid NOT NULL REFERENCES securevault.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at)
);
CREATE INDEX sessions_user_idx ON securevault.sessions (user_id);
CREATE INDEX sessions_expiry_idx ON securevault.sessions (expires_at);

CREATE TABLE securevault.password_reset_tokens (
  digest bytea PRIMARY KEY CHECK (octet_length(digest) = 32),
  user_id uuid NOT NULL REFERENCES securevault.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  used_at timestamptz CHECK (used_at >= created_at)
);
CREATE INDEX reset_user_idx ON securevault.password_reset_tokens (user_id);
CREATE INDEX reset_expiry_idx ON securevault.password_reset_tokens (expires_at);

CREATE TABLE securevault.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES securevault.users(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES securevault.users(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'account_registered', 'login_success', 'login_failure', 'logout', 'access_denied',
    'role_changed', 'reset_requested', 'password_reset', 'password_changed', 'login_alert'
  )),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_recent_idx ON securevault.security_events (occurred_at DESC, id DESC);
CREATE INDEX events_type_recent_idx ON securevault.security_events (event_type, occurred_at DESC, id DESC);
CREATE INDEX events_actor_idx ON securevault.security_events (actor_id);
CREATE INDEX events_subject_idx ON securevault.security_events (subject_id);

CREATE TABLE securevault.rate_limits (
  digest bytea NOT NULL CHECK (octet_length(digest) = 32),
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (digest, window_start)
);
CREATE INDEX rate_limits_expiry_idx ON securevault.rate_limits (window_start);

ALTER TABLE securevault.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE securevault.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE securevault.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE securevault.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE securevault.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE securevault.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_read ON securevault.users FOR SELECT TO securevault_app USING (
  id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
  OR email = (SELECT current_setting('securevault.email', true))
  OR (SELECT current_setting('securevault.admin', true)) = 'yes'
);
CREATE POLICY users_register ON securevault.users FOR INSERT TO securevault_app WITH CHECK (
  role = 'user' AND status = 'active' AND email = (SELECT current_setting('securevault.email', true))
);
CREATE POLICY users_update ON securevault.users FOR UPDATE TO securevault_app USING (
  id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
  OR email = (SELECT current_setting('securevault.email', true))
) WITH CHECK (
  id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
  OR email = (SELECT current_setting('securevault.email', true))
);
CREATE POLICY notes_owner ON securevault.notes TO securevault_app USING (
  owner_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
) WITH CHECK (
  owner_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY sessions_read ON securevault.sessions FOR SELECT TO securevault_app USING (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
  OR digest = (SELECT decode(current_setting('securevault.session', true), 'hex'))
);
CREATE POLICY sessions_write ON securevault.sessions FOR INSERT TO securevault_app WITH CHECK (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY sessions_delete ON securevault.sessions FOR DELETE TO securevault_app USING (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY reset_read ON securevault.password_reset_tokens FOR SELECT TO securevault_app USING (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
  OR digest = (SELECT decode(current_setting('securevault.reset', true), 'hex'))
);
CREATE POLICY reset_write ON securevault.password_reset_tokens FOR INSERT TO securevault_app WITH CHECK (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY reset_update ON securevault.password_reset_tokens FOR UPDATE TO securevault_app USING (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
) WITH CHECK (
  user_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY events_read ON securevault.security_events FOR SELECT TO securevault_app USING (
  (SELECT current_setting('securevault.admin', true)) = 'yes'
  OR actor_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY events_append ON securevault.security_events FOR INSERT TO securevault_app WITH CHECK (
  actor_id IS NULL OR actor_id = (SELECT nullif(current_setting('securevault.actor', true), '')::uuid)
);
CREATE POLICY rate_limits_access ON securevault.rate_limits TO securevault_app USING (true) WITH CHECK (true);

GRANT SELECT ON securevault.users TO securevault_app;
GRANT INSERT (name, email, password_hash),
  UPDATE (name, phone_encrypted, password_hash, failed_attempts, locked_until, updated_at)
  ON securevault.users TO securevault_app;
GRANT SELECT, DELETE ON securevault.notes TO securevault_app;
GRANT INSERT (id, owner_id, title_encrypted, body_encrypted),
  UPDATE (title_encrypted, body_encrypted, updated_at) ON securevault.notes TO securevault_app;
GRANT SELECT, INSERT, DELETE ON securevault.sessions TO securevault_app;
GRANT SELECT, INSERT, UPDATE (used_at) ON securevault.password_reset_tokens TO securevault_app;
GRANT SELECT, INSERT (actor_id, subject_id, event_type) ON securevault.security_events TO securevault_app;
GRANT SELECT, INSERT, UPDATE (attempts), DELETE ON securevault.rate_limits TO securevault_app;

CREATE FUNCTION securevault.change_role(target uuid, new_role text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  actor uuid := nullif(current_setting('securevault.actor', true), '')::uuid;
  previous_role text;
BEGIN
  PERFORM pg_advisory_xact_lock(727102, 1);
  IF actor IS NULL OR NOT EXISTS (
    SELECT 1 FROM securevault.users WHERE id = actor AND role = 'admin' AND status = 'active'
  ) THEN
    RETURN 'forbidden';
  END IF;
  IF new_role IS NULL OR new_role NOT IN ('admin', 'user') THEN
    RETURN 'invalid';
  END IF;
  SELECT role INTO previous_role FROM securevault.users WHERE id = target AND status = 'active';
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF previous_role = new_role THEN RETURN 'unchanged'; END IF;
  IF previous_role = 'admin' AND new_role = 'user' AND NOT EXISTS (
    SELECT 1 FROM securevault.users WHERE role = 'admin' AND status = 'active' AND id <> target
  ) THEN
    RETURN 'last_admin';
  END IF;
  UPDATE securevault.users SET role = new_role, updated_at = greatest(now(), updated_at) WHERE id = target;
  INSERT INTO securevault.security_events (actor_id, subject_id, event_type) VALUES (actor, target, 'role_changed');
  RETURN 'changed';
END
$$;
REVOKE ALL ON FUNCTION securevault.change_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION securevault.change_role(uuid, text) TO securevault_app;

DO $$
BEGIN
  IF has_database_privilege('securevault_app', current_database(), 'CREATE')
    OR EXISTS (
      SELECT 1 FROM pg_namespace WHERE has_schema_privilege('securevault_app', oid, 'CREATE')
    )
    OR EXISTS (
      SELECT 1 FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')
        AND has_schema_privilege(oid, 'securevault', 'USAGE')
    ) THEN
    RAISE EXCEPTION 'Unexpected existing PostgreSQL privileges for SecureVault';
  END IF;
END
$$;
