ALTER TABLE products ADD COLUMN agent_knowledge text NOT NULL DEFAULT '{}';
CREATE TABLE store_agents (
 store_id text PRIMARY KEY REFERENCES stores(id),
 phone_number_id text NOT NULL UNIQUE,
 assistant_id text NOT NULL DEFAULT '',
 phone_number text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'draft',
 synced_at text NOT NULL DEFAULT '',
 snapshot_hash text NOT NULL DEFAULT '',
 updated_at text NOT NULL
);
