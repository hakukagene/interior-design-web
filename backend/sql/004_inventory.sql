CREATE INDEX IF NOT EXISTS selected_listing_orders ON orders(listing_id) WHERE status='selected';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
UPDATE users SET is_demo=true WHERE email LIKE '%@demo.invalid' AND EXISTS
  (SELECT 1 FROM listings WHERE owner_id=users.id AND details ? 'sampleKey');
