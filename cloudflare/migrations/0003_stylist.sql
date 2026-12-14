-- Reservations are never refunded on failure. A deleted user must not free global slots.
CREATE TABLE IF NOT EXISTS stylist_usage (
  day TEXT NOT NULL,
  slot INTEGER NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (day, slot)
);
CREATE TABLE IF NOT EXISTS stylist_picks (
  message_id INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES closet_items(id) ON DELETE CASCADE,
  PRIMARY KEY (message_id, item_id)
);
CREATE INDEX IF NOT EXISTS stylist_picks_item_idx ON stylist_picks(item_id);
