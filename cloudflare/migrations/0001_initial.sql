PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT UNIQUE,
  password TEXT NOT NULL,
  avatar_key TEXT,
  avatar_url TEXT,
  avatar_bytes INTEGER NOT NULL DEFAULT 0 CHECK (avatar_bytes >= 0),
  storage_bytes INTEGER NOT NULL DEFAULT 0 CHECK (storage_bytes >= 0),
  gender TEXT,
  birthday TEXT,
  address TEXT,
  membership_type TEXT NOT NULL DEFAULT 'free',
  membership_started_at TEXT,
  membership_expires_at TEXT
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_login_limits (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_started_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);

CREATE TABLE IF NOT EXISTS verification_codes (
  id INTEGER PRIMARY KEY,
  target TEXT NOT NULL,
  type TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0, 1)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS verification_codes_target_idx ON verification_codes(target, type, used, created_at DESC);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  language TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS closet_items (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  color TEXT NOT NULL,
  brand TEXT,
  image_key TEXT,
  image_url TEXT,
  image_bytes INTEGER NOT NULL DEFAULT 0 CHECK (image_bytes >= 0),
  price REAL NOT NULL,
  currency TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  season TEXT NOT NULL,
  purchase_date TEXT NOT NULL,
  wear_count INTEGER NOT NULL DEFAULT 0,
  score INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS closet_items_user_page_idx ON closet_items(user_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS image_upload_events (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  uploaded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS image_upload_events_user_time_idx ON image_upload_events(user_id, uploaded_at DESC);

CREATE TABLE IF NOT EXISTS storage_global (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  bytes_used INTEGER NOT NULL DEFAULT 0 CHECK (bytes_used >= 0)
);
INSERT OR IGNORE INTO storage_global (id, bytes_used) VALUES (1, 0);

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES closet_items(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  color TEXT NOT NULL,
  brand TEXT,
  image_key TEXT,
  image_url TEXT,
  price REAL NOT NULL,
  currency TEXT NOT NULL,
  seller TEXT NOT NULL,
  condition_label TEXT NOT NULL,
  distance_label TEXT NOT NULL,
  season TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  is_nearby INTEGER NOT NULL DEFAULT 0 CHECK (is_nearby IN (0, 1)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS marketplace_listings_page_idx ON marketplace_listings(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS marketplace_listings_user_idx ON marketplace_listings(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_listings_item_unique_idx ON marketplace_listings(item_id) WHERE item_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS marketplace_favorites (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS outfits (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS outfits_user_created_idx ON outfits(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS outfit_items (
  id INTEGER PRIMARY KEY,
  outfit_id TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES closet_items(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS outfit_items_outfit_id_idx ON outfit_items(outfit_id, id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sender TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_messages_user_id_idx ON chat_messages(user_id, id);

CREATE TABLE IF NOT EXISTS marketplace_messages (
  id INTEGER PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS marketplace_messages_listing_idx ON marketplace_messages(listing_id, id);
