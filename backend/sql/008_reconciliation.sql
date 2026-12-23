-- Reserve each gateway reference permanently, even when a later refund
-- supersedes a void. Keep the original invoice fields for historical audit.
CREATE TABLE bank_references(
 gateway text NOT NULL, reference text NOT NULL, invoice_id uuid NOT NULL REFERENCES invoices,
 operation text NOT NULL, actor uuid REFERENCES users, recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(gateway,reference)
);
INSERT INTO bank_references(gateway,reference,invoice_id,operation,actor,recorded_at)
SELECT gateway,upper(trim(ref)),i.id,'import',reconciled_by,coalesce(reconciled_at,created_at)
FROM invoices i CROSS JOIN LATERAL unnest(ARRAY[void_reference,reconciliation_ref]) AS refs(ref)
WHERE ref IS NOT NULL AND gateway IS NOT NULL ORDER BY i.created_at,i.id
ON CONFLICT DO NOTHING;
-- Old invoices may have the same reference in different columns.
-- Retain both records and allow late payment capture on each.
DROP INDEX IF EXISTS invoice_void_reference;
ALTER TABLE cancellation_events ADD COLUMN reason text;
ALTER TABLE orders ADD COLUMN handover_requested_at timestamptz, ADD COLUMN handed_over_at timestamptz;
