ALTER TABLE orders
  ADD COLUMN area_m2 numeric(12,2) CHECK (area_m2 > 0),
  ADD COLUMN plan_id uuid REFERENCES uploads,
  ADD COLUMN booked_day date,
  ADD COLUMN reserved_qty integer CHECK (reserved_qty > 0),
  ADD COLUMN shipment jsonb;
CREATE UNIQUE INDEX one_active_booking ON orders(target_id, booked_day)
  WHERE booked_day IS NOT NULL AND status IN ('open','selected');

CREATE TABLE carts (
 uid uuid PRIMARY KEY REFERENCES users, revision integer NOT NULL DEFAULT 0,
 items jsonb NOT NULL DEFAULT '[]'
);
CREATE TABLE coupons (
 listing_id uuid PRIMARY KEY REFERENCES listings, code text NOT NULL,
 discount integer NOT NULL CHECK (discount BETWEEN 1 AND 100)
);
CREATE TABLE product_reviews (
 listing_id uuid REFERENCES listings, uid uuid REFERENCES users, stars integer CHECK (stars BETWEEN 1 AND 5),
 body text NOT NULL, created_at timestamptz DEFAULT now(), PRIMARY KEY (listing_id,uid)
);
CREATE TABLE follows (uid uuid REFERENCES users, provider uuid REFERENCES users, PRIMARY KEY(uid,provider));
CREATE TABLE watches (uid uuid REFERENCES users, job uuid REFERENCES orders, PRIMARY KEY(uid,job));
CREATE TABLE closing_reminders (
 uid uuid REFERENCES users, job uuid REFERENCES orders, deadline timestamptz, PRIMARY KEY(uid,job,deadline)
);
CREATE FUNCTION notify_followers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.active AND NOT NEW.hidden THEN
   INSERT INTO notices(uid,body,href)
   SELECT uid,'Дагасан гүйцэтгэгч шинэ зар нэмлээ','/services/'||NEW.id FROM follows WHERE provider=NEW.owner_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER new_listing_notice AFTER INSERT ON listings FOR EACH ROW EXECUTE FUNCTION notify_followers();

-- Only the transition out of an open request can release the reservation.
CREATE FUNCTION release_units() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.reserved_qty IS NOT NULL AND OLD.status='open' AND NEW.status IN ('declined','cancelled') THEN
   UPDATE listings SET details=jsonb_set(details,'{stock}',to_jsonb((details->>'stock')::int+OLD.reserved_qty))
     WHERE id=OLD.listing_id AND details ? 'stock';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER release_stock AFTER UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION release_units();

CREATE TABLE credentials_review (
 provider uuid PRIMARY KEY REFERENCES users, document uuid NOT NULL REFERENCES uploads,
 label text NOT NULL, approved boolean DEFAULT false
);
CREATE FUNCTION reset_credential() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.name<>OLD.name THEN UPDATE credentials_review SET approved=false WHERE provider=NEW.id; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER rename_credential AFTER UPDATE OF name ON users FOR EACH ROW EXECUTE FUNCTION reset_credential();
