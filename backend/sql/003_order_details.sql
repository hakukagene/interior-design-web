ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_details jsonb NOT NULL DEFAULT '{}'::jsonb;
