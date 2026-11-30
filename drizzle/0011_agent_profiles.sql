ALTER TABLE web_store_agents ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE web_store_agents ADD COLUMN avatar TEXT NOT NULL DEFAULT 'lime';
--> statement-breakpoint
ALTER TABLE web_store_agents ADD COLUMN credential_hash TEXT NOT NULL DEFAULT '';
