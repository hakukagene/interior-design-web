ALTER TABLE users ADD COLUMN phone text UNIQUE, ADD COLUMN google_id text UNIQUE,
 ADD COLUMN verified_email boolean NOT NULL DEFAULT false, ADD COLUMN disabled boolean NOT NULL DEFAULT false,
 ADD COLUMN deleted_at timestamptz, ADD COLUMN avatar text DEFAULT '', ADD COLUMN prefs jsonb NOT NULL DEFAULT '{}';
CREATE TABLE challenges (
 target text, purpose text, digest text NOT NULL, expires timestamptz, attempts int DEFAULT 0,
 sent timestamptz DEFAULT now(), PRIMARY KEY(target,purpose));
CREATE TABLE favorites (uid uuid REFERENCES users, kind text, item uuid, PRIMARY KEY(uid,kind,item));
CREATE TABLE memberships (org uuid REFERENCES organizations(owner_id), uid uuid REFERENCES users,
 permissions text[], PRIMARY KEY(org,uid));
CREATE TABLE resources (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org uuid REFERENCES organizations(owner_id),
 kind text, name text, detail text, created_at timestamptz DEFAULT now());
CREATE TABLE blocks (uid uuid REFERENCES users, peer uuid REFERENCES users, PRIMARY KEY(uid,peer));
ALTER TABLE messages ADD COLUMN attachment jsonb;
CREATE TABLE uploads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid REFERENCES users,
 name text, mime text, bytes bytea, object_key text, public boolean NOT NULL);
CREATE TABLE complaints (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reporter uuid REFERENCES users,
 message_id uuid REFERENCES messages, order_id uuid REFERENCES orders, reason text,
 response text, created_at timestamptz DEFAULT now());
CREATE TABLE notices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), uid uuid REFERENCES users, body text, href text,
 seen boolean DEFAULT false, created_at timestamptz DEFAULT now());
CREATE INDEX notices_uid ON notices(uid,created_at DESC);
CREATE TABLE subscriptions(endpoint text PRIMARY KEY, uid uuid REFERENCES users, keys jsonb);
CREATE TABLE admin_log (id bigserial PRIMARY KEY, actor uuid REFERENCES users, action text, subject text, created_at timestamptz DEFAULT now());
CREATE TABLE settings (key text PRIMARY KEY, value text);
CREATE TABLE metrics (day date DEFAULT current_date, page text, hits int DEFAULT 1, PRIMARY KEY(day,page));
ALTER TABLE listings ADD COLUMN hidden boolean NOT NULL DEFAULT false;
CREATE INDEX listings_text ON listings USING gin(to_tsvector('simple',title||' '||description||' '||loc));
CREATE INDEX listings_recent ON listings(created_at DESC,id) WHERE active AND NOT hidden;
CREATE TABLE invoices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES orders, payer uuid REFERENCES users,
 seller uuid REFERENCES users, purpose text, item uuid, label text, amount integer NOT NULL CHECK(amount>0),
 status text NOT NULL DEFAULT 'issued', gateway text, external_id text, checkout jsonb, payment_id text, receipt jsonb,
 created_at timestamptz DEFAULT now(), paid_at timestamptz, refunded_at timestamptz, UNIQUE(gateway,payment_id));
CREATE INDEX invoices_order ON invoices(order_id);
CREATE INDEX invoices_payer ON invoices(payer,created_at DESC);
CREATE TABLE signatures (order_id uuid REFERENCES orders, uid uuid REFERENCES users, digest text, signer text,
 created_at timestamptz DEFAULT now(),PRIMARY KEY(order_id,uid,digest));
CREATE TABLE promotions (invoice_id uuid PRIMARY KEY REFERENCES invoices, uid uuid REFERENCES users,
 kind text, item uuid, expires timestamptz);
CREATE TABLE leads (org uuid REFERENCES organizations(owner_id), customer uuid REFERENCES users, note text,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz DEFAULT now());
CREATE TABLE commissions (invoice_id uuid PRIMARY KEY REFERENCES invoices, amount integer NOT NULL);
CREATE TABLE delivery_queue (id bigserial PRIMARY KEY, uid uuid REFERENCES users, body text, attempts int DEFAULT 0, due timestamptz DEFAULT now());
CREATE FUNCTION enqueue_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO delivery_queue(uid,body) VALUES(NEW.uid,NEW.body);
 RETURN NEW;
END $$;
CREATE TRIGGER notify_delivery AFTER INSERT ON notices FOR EACH ROW EXECUTE FUNCTION enqueue_notice();
CREATE FUNCTION tender_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO notices(uid,body,href) VALUES(NEW.recipient_id,NEW.body,'/orders/'||NEW.order_id);
 RETURN NEW;
END $$;
CREATE TRIGGER notify_tender AFTER INSERT ON tender_alerts FOR EACH ROW EXECUTE FUNCTION tender_notice();

-- Never include buyer details, identities of bidders or quotes in subscription notices.
CREATE FUNCTION opportunity_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.type='tender' THEN
  INSERT INTO notices(uid,body,href)
   SELECT DISTINCT p.uid,'Шинэ тендер · '||NEW.title,'/orders/'||NEW.id
   FROM promotions p WHERE p.kind='tender' AND p.expires>now();
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER new_opportunity AFTER INSERT ON orders FOR EACH ROW EXECUTE FUNCTION opportunity_notice();
CREATE OR REPLACE VIEW provider_stats AS
 SELECT o.selected_id, count(*)::int completed,
 round(avg((w.data->'review'->>'rating')::numeric) FILTER(WHERE w.data->>'hidden' IS DISTINCT FROM 'true'),1)::float rating,
 count(w.data->'review'->>'rating') FILTER(WHERE w.data->>'hidden' IS DISTINCT FROM 'true')::int review_count
 FROM orders o JOIN project_workspaces w ON w.order_id=o.id
 WHERE w.data->>'status'='completed' GROUP BY o.selected_id;

