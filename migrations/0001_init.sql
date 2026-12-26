-- Ats Resume Converter: the site's own D1 schema (backend-contract.md).
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT, expires_at INTEGER);
CREATE TABLE IF NOT EXISTS plans (key TEXT PRIMARY KEY, converts_per_month INTEGER, ai_rewrites_per_period INTEGER, max_file_mb INTEGER, price_usd REAL, billing_period TEXT);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT, plan_key TEXT, status TEXT, webhook_verified INTEGER DEFAULT 0, created_at INTEGER);
CREATE TABLE IF NOT EXISTS usage_counters (subject TEXT, period TEXT, converts INTEGER DEFAULT 0, ai_rewrites INTEGER DEFAULT 0, PRIMARY KEY (subject, period));
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, message TEXT, email TEXT, created_at INTEGER, read_flag INTEGER DEFAULT 0);
-- The measurement kit's event store (owner-accounts.md): aggregate analytics,
-- sid only in session mode; index for the data view's time-ordered reads.
CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT, path TEXT, props TEXT, occurred_at TEXT, sid TEXT);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
