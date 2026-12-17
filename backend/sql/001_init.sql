CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL,
 password_hash text NOT NULL, name text NOT NULL, contact text NOT NULL DEFAULT '',
 role text NOT NULL CHECK(role IN ('customer','org','free','admin')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS organizations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid UNIQUE NOT NULL REFERENCES users(id),
 name text NOT NULL, verified boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (id integer PRIMARY KEY, name text NOT NULL);
INSERT INTO categories VALUES (0,'Дизайн ба зураг төсөл'),(1,'Барилга ба засвар'),(2,'Тавилга үйлдвэрлэл'),(3,'Материал ба худалдаа'),(4,'Тоног төхөөрөмж ба түрээс'),(5,'Нэмэлт үйлчилгээ') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS listings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id),
 title text NOT NULL, cat integer NOT NULL REFERENCES categories(id),
 kind text NOT NULL CHECK(kind IN ('Үйлчилгээ','Бүтээгдэхүүн','Түрээс')),
 price integer NOT NULL CHECK(price>=0), unit text NOT NULL DEFAULT '', loc text NOT NULL,
 description text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id),
 target_id uuid REFERENCES users(id), listing_id uuid REFERENCES listings(id),
 type text NOT NULL CHECK(type IN ('direct','rfq','tender')), title text NOT NULL,
 cat integer NOT NULL REFERENCES categories(id), budget integer NOT NULL CHECK(budget>=0),
 loc text NOT NULL, description text NOT NULL, deadline timestamptz,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','selected')),
 selected_id uuid REFERENCES users(id), agreed_price integer CHECK(agreed_price>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(type<>'direct' OR target_id IS NOT NULL), CHECK(type<>'tender' OR deadline IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS quotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 provider_id uuid NOT NULL REFERENCES users(id), price integer NOT NULL CHECK(price>=0),
 days integer NOT NULL CHECK(days>0), description text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id,provider_id)
);
CREATE TABLE IF NOT EXISTS messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 sender_id uuid NOT NULL REFERENCES users(id), recipient_id uuid NOT NULL REFERENCES users(id),
 body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK(sender_id<>recipient_id)
);
CREATE INDEX IF NOT EXISTS listings_owner_idx ON listings(owner_id);
CREATE INDEX IF NOT EXISTS orders_owner_idx ON orders(owner_id);
CREATE INDEX IF NOT EXISTS quotes_order_idx ON quotes(order_id);
CREATE INDEX IF NOT EXISTS messages_order_idx ON messages(order_id,created_at);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

-- Public provider directory and self-managed portfolio (idempotent, non-destructive).
CREATE TABLE IF NOT EXISTS provider_profiles (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 bio text NOT NULL DEFAULT '',
 location text NOT NULL DEFAULT '',
 website text NOT NULL DEFAULT '',
 social text NOT NULL DEFAULT '',
 experience_years integer CHECK(experience_years BETWEEN 0 AND 100),
 availability text NOT NULL DEFAULT 'unspecified' CHECK(availability IN ('unspecified','available','busy')),
 portfolio jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(portfolio)='array'),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_plans (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS project_workspaces (
 order_id uuid PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);

-- V0.12: order cancellation/decline, versioned quotes, message read state (idempotent, non-destructive).
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK(status IN ('open','closed','selected','cancelled','declined'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='messages' AND column_name='read_at') THEN
  ALTER TABLE messages ADD COLUMN read_at timestamptz;
  UPDATE messages SET read_at=created_at; -- messages sent before this feature count as read
 END IF;
END $$;
CREATE INDEX IF NOT EXISTS messages_unread_idx ON messages(recipient_id) WHERE read_at IS NULL;

ALTER TABLE listings ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}';
ALTER TABLE listings ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]';
CREATE TABLE IF NOT EXISTS market_banner (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 listing_id uuid REFERENCES listings(id) ON DELETE SET NULL
);

ALTER TABLE provider_profiles ADD COLUMN IF NOT EXISTS studio jsonb NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS freelancer_verified boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS message_reply_pairs ON messages(order_id,sender_id,recipient_id,created_at);
CREATE OR REPLACE VIEW provider_stats AS
 SELECT o.selected_id, count(*)::int completed,
 round(avg((w.data->'review'->>'rating')::numeric),1)::float rating,
 count(w.data->'review'->>'rating')::int review_count
 FROM orders o JOIN project_workspaces w ON w.order_id=o.id
 WHERE w.data->>'status'='completed' GROUP BY o.selected_id;
CREATE OR REPLACE VIEW provider_replies AS
 SELECT incoming.recipient_id,round(avg(extract(epoch FROM (reply.sent-incoming.sent)))/60)::int minutes
 FROM (SELECT order_id,sender_id,recipient_id,min(created_at) sent
       FROM messages GROUP BY order_id,sender_id,recipient_id) incoming
 JOIN LATERAL (SELECT min(created_at) sent FROM messages m
   WHERE m.order_id=incoming.order_id AND m.sender_id=incoming.recipient_id
   AND m.recipient_id=incoming.sender_id AND m.created_at>incoming.sent) reply ON true
 GROUP BY incoming.recipient_id;

CREATE TABLE IF NOT EXISTS room_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_plans_by_owner ON room_plans(user_id,updated_at DESC);
-- A stable key makes the import safe on every restart.
INSERT INTO room_plans(id,user_id,data,updated_at)
 SELECT user_id,user_id,data,updated_at FROM customer_plans ON CONFLICT(id) DO NOTHING;

ALTER TABLE quotes ADD COLUMN IF NOT EXISTS warranty_months integer CHECK(warranty_months BETWEEN 0 AND 1200);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS tender_rules jsonb NOT NULL DEFAULT '{"requirements":"","price":50,"days":30,"warranty":20}';
CREATE TABLE IF NOT EXISTS tender_files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 name text NOT NULL,content bytea NOT NULL
);
CREATE INDEX IF NOT EXISTS tender_files_order ON tender_files(order_id);
CREATE TABLE IF NOT EXISTS tender_questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 question text NOT NULL,answer text,asked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tender_questions_order ON tender_questions(order_id);
CREATE TABLE IF NOT EXISTS tender_alerts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,body text NOT NULL,created_at timestamptz DEFAULT now(),seen boolean DEFAULT false
);
CREATE INDEX IF NOT EXISTS tender_alerts_by_user ON tender_alerts(recipient_id,created_at DESC);

CREATE TABLE IF NOT EXISTS project_photos (
 id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 mime text NOT NULL, content bytea NOT NULL
);
