CREATE TABLE IF NOT EXISTS progress_rooms (
 id TEXT PRIMARY KEY NOT NULL,
 data TEXT NOT NULL DEFAULT '{}',
 revision INTEGER NOT NULL DEFAULT 0,
 updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS device_pairs (
 code_hash TEXT PRIMARY KEY NOT NULL,
 room_id TEXT NOT NULL UNIQUE,
 sealed TEXT NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS device_pairs_expiry ON device_pairs(expires);
