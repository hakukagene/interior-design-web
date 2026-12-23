CREATE TABLE invoice_intents (
 actor uuid NOT NULL REFERENCES users,
 request_key uuid NOT NULL,
 payload jsonb NOT NULL,
 invoice_id uuid NOT NULL REFERENCES invoices,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(actor,request_key)
);
CREATE INDEX invoice_intent_retries ON invoice_intents(actor,created_at);
ALTER TABLE invoices ADD COLUMN void_reference text;
CREATE UNIQUE INDEX invoice_void_reference ON invoices(gateway,void_reference) WHERE void_reference IS NOT NULL;
