CREATE TABLE web_conversations (
 id TEXT PRIMARY KEY NOT NULL,
 store_id TEXT NOT NULL REFERENCES stores(id),
 session_hash TEXT NOT NULL,
 assistant_id TEXT NOT NULL,
 vapi_call_id TEXT UNIQUE,
 status TEXT NOT NULL DEFAULT 'prepared',
 created_at TEXT NOT NULL,
 started_at TEXT,
 ended_at TEXT,
 duration_seconds INTEGER NOT NULL DEFAULT 0,
 messages TEXT NOT NULL DEFAULT '[]',
 end_reason TEXT NOT NULL DEFAULT '',
 synced_at TEXT NOT NULL DEFAULT '',
 product_snapshot TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX idx_conversations_store ON web_conversations(store_id,created_at);
CREATE INDEX idx_conversations_session ON web_conversations(session_hash,created_at);
