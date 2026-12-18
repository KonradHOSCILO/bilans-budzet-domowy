-- Każda zapisana operacja zachowuje datę, kwotę, kategorię i rachunek.
BEGIN;
ALTER TABLE "transactions"
    DROP COLUMN IF EXISTS "recurring_transaction_id",
    DROP COLUMN IF EXISTS "occurrence_date";
DROP TABLE IF EXISTS "recurring_transactions";
COMMIT;
