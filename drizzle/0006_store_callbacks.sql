CREATE TABLE store_callbacks (
 id text PRIMARY KEY,
 store_id text NOT NULL REFERENCES stores(id),
 session_hash text NOT NULL,
 destination_hash text NOT NULL,
 status text NOT NULL DEFAULT 'pending',
 call_id text NOT NULL DEFAULT '',
 created_at text NOT NULL
);
CREATE INDEX idx_callbacks_store_time ON store_callbacks(store_id,created_at);
CREATE INDEX idx_callbacks_destination_time ON store_callbacks(destination_hash,created_at);
CREATE INDEX idx_callbacks_session_time ON store_callbacks(session_hash,created_at);
