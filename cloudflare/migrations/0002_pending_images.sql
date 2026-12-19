-- Every R2 object that may exist but is not referenced yet (upload in flight) or
-- any more (waiting for removal). event_at is set only for uploads, to refund them.
CREATE TABLE IF NOT EXISTS pending_images (
  key TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bytes INTEGER NOT NULL CHECK (bytes >= 0),
  created_at TEXT NOT NULL,
  event_at TEXT
);
CREATE INDEX IF NOT EXISTS pending_images_created_idx ON pending_images(created_at);
CREATE INDEX IF NOT EXISTS pending_images_user_idx ON pending_images(user_id);
