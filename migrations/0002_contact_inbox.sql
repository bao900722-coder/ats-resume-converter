-- shipsite_contact_messages → the Studio inbox contract (owner-accounts.md):
-- id "msg_" + 16 lowercase hex, path the form was sent from, payload JSON
-- (name, email, message, any other field the form carries), created_at ISO.
-- The previous table kept message/email as columns and an epoch-ms created_at;
-- the one row already stored is carried over.
CREATE TABLE shipsite_contact_messages_new (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL DEFAULT '/contact/',
  payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT ''
);

INSERT INTO shipsite_contact_messages_new (id, path, payload, created_at)
  SELECT
    id,
    '/contact/',
    json_object('email', COALESCE(email, ''), 'message', COALESCE(message, '')),
    strftime('%Y-%m-%dT%H:%M:%SZ', created_at / 1000.0, 'unixepoch')
  FROM shipsite_contact_messages;

DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_new RENAME TO shipsite_contact_messages;
