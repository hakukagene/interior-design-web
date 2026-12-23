ALTER TABLE orders ADD COLUMN request_key uuid, ADD COLUMN request_fingerprint text,
  ADD COLUMN cancellation_by uuid REFERENCES users, ADD COLUMN reserved_qty numeric;
CREATE UNIQUE INDEX order_request_key ON orders(owner_id,request_key) WHERE request_key IS NOT NULL;
CREATE INDEX order_retry ON orders(owner_id,request_fingerprint,created_at);
CREATE TABLE cancellation_events (
  id bigserial PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders, actor uuid NOT NULL REFERENCES users,
  action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE invoices ADD COLUMN review_requested_at timestamptz, ADD COLUMN reconciliation_ref text,
  ADD COLUMN reconciled_at timestamptz, ADD COLUMN reconciled_by uuid REFERENCES users;
CREATE UNIQUE INDEX invoice_resolution ON invoices(gateway,reconciliation_ref) WHERE reconciliation_ref IS NOT NULL;
CREATE INDEX invoice_queue ON invoices(status,created_at);
