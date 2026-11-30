ALTER TABLE stores ADD COLUMN agent_number text;
CREATE UNIQUE INDEX idx_stores_agent_number ON stores(agent_number) WHERE agent_number IS NOT NULL;
UPDATE stores SET agent_number=(SELECT phone_number FROM store_agents WHERE store_id=stores.id AND status='connected' AND phone_number!='') WHERE EXISTS (SELECT 1 FROM store_agents WHERE store_id=stores.id AND status='connected' AND phone_number!='');
