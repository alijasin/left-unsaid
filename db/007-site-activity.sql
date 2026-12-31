CREATE TABLE IF NOT EXISTS site_activity (
 event_id UUID PRIMARY KEY,
 day DATE NOT NULL,
 visitor_hash TEXT NOT NULL,
 network_hash TEXT NOT NULL,
 account_hash TEXT,
 is_admin BOOLEAN NOT NULL DEFAULT FALSE,
 kind TEXT NOT NULL CHECK (kind IN ('page','reading','save_error')),
 area TEXT NOT NULL,
 play_slug TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS site_activity_day_idx ON site_activity(day);
