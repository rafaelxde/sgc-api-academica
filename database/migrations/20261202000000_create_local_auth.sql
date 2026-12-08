DO $role$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sgc_access') THEN
    CREATE ROLE sgc_access NOLOGIN;
  END IF;
END;
$role$;

GRANT sgc_access TO CURRENT_USER;
CREATE SCHEMA sgc_auth;
REVOKE ALL ON SCHEMA sgc_auth FROM PUBLIC;
GRANT USAGE ON SCHEMA sgc_auth, public TO sgc_access;

CREATE TABLE sgc_auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL
);

CREATE TABLE sgc_auth.sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES sgc_auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expiration_idx ON sgc_auth.sessions (expires_at);

CREATE FUNCTION sgc_auth.current_user_id()
RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT nullif(current_setting('sgc.user_id', true), '')::uuid;
$$;
REVOKE EXECUTE ON FUNCTION sgc_auth.current_user_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sgc_auth.current_user_id() TO sgc_access;
