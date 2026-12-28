CREATE TABLE IF NOT EXISTS ats_users (
  id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL,
  name TEXT, picture TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ats_auth_attempts (
  state_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, return_to TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ats_sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES ats_users(id), expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ats_sessions_expiry ON ats_sessions(expires_at);
CREATE TABLE IF NOT EXISTS ats_orders (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES ats_users(id), plan_key TEXT NOT NULL,
  product_id TEXT NOT NULL, mode TEXT NOT NULL, status TEXT NOT NULL, provider_order_id TEXT,
  access_until INTEGER, intro_coupon TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ats_orders_user ON ats_orders(user_id, status, access_until);
CREATE TABLE IF NOT EXISTS ats_payment_events (
  event_type TEXT NOT NULL, event_id TEXT NOT NULL, order_id TEXT NOT NULL,
  received_at INTEGER NOT NULL, PRIMARY KEY(event_type, event_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ats_orders_pending ON ats_orders(user_id,plan_key,mode) WHERE status='pending';
