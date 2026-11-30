CREATE TABLE web_store_agents(id text PRIMARY KEY,store_id text NOT NULL UNIQUE REFERENCES stores(id),assistant_id text UNIQUE,status text NOT NULL DEFAULT 'draft',snapshot_hash text NOT NULL DEFAULT '',synced_at text NOT NULL DEFAULT '',updated_at text NOT NULL);
INSERT INTO web_store_agents(id,store_id,updated_at) SELECT lower(hex(randomblob(16))),id,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM stores;
CREATE TABLE web_call_presence(id text PRIMARY KEY,session_hash text NOT NULL,store_id text NOT NULL REFERENCES stores(id),last_seen text NOT NULL,UNIQUE(session_hash,store_id));
CREATE TABLE web_call_invites(id text PRIMARY KEY,presence_id text NOT NULL REFERENCES web_call_presence(id),store_id text NOT NULL REFERENCES stores(id),status text NOT NULL DEFAULT 'ringing',created_at text NOT NULL,expires_at text NOT NULL);
CREATE INDEX idx_web_invites_presence ON web_call_invites(presence_id,status,expires_at);
CREATE TABLE web_call_attempts(id text PRIMARY KEY,store_id text NOT NULL REFERENCES stores(id),session_hash text NOT NULL,created_at text NOT NULL);
CREATE INDEX idx_web_attempts_session ON web_call_attempts(session_hash,created_at);
