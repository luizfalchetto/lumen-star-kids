export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'CLIENT' CHECK (role IN ('ADMIN','CLIENT')),
  active         BOOLEAN NOT NULL DEFAULT TRUE,
  plan_until     TIMESTAMPTZ,
  must_change_pwd BOOLEAN NOT NULL DEFAULT TRUE,
  failed_logins  INT NOT NULL DEFAULT 0,
  locked_until   TIMESTAMPTZ,
  ai_day         TEXT,
  ai_count       INT NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  id             TEXT PRIMARY KEY,
  token_hash     TEXT NOT NULL UNIQUE,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_agent     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen      TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at     TIMESTAMPTZ,
  revoke_reason  TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE TABLE IF NOT EXISTS kids (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  avatar         TEXT NOT NULL,
  age            TEXT NOT NULL,
  rate           REAL NOT NULL DEFAULT 0.8,
  start          TEXT NOT NULL,
  data           JSONB NOT NULL DEFAULT '{}'::jsonb,
  consent_at     TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kids_user_idx ON kids(user_id);
CREATE TABLE IF NOT EXISTS rate_limits (
  key            TEXT PRIMARY KEY,
  count          INT NOT NULL DEFAULT 0,
  reset_at       TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id             BIGSERIAL PRIMARY KEY,
  at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id       TEXT,
  action         TEXT NOT NULL,
  target         TEXT,
  ip_hash        TEXT,
  detail         TEXT
);
CREATE INDEX IF NOT EXISTS audit_at_idx ON audit_log(at DESC);
ALTER TABLE kids ADD COLUMN IF NOT EXISTS class_days TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS reminders BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS unsub_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_reminder TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_from TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS expiry_notice INT;
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash     TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at     TIMESTAMPTZ NOT NULL,
  used_at        TIMESTAMPTZ
);
DELETE FROM password_resets WHERE expires_at < now() - interval '7 days';
DELETE FROM rate_limits WHERE reset_at < now() - interval '1 day';
DELETE FROM audit_log WHERE at < now() - interval '365 days';
DELETE FROM sessions WHERE revoked_at IS NOT NULL AND revoked_at < now() - interval '30 days';
`;
