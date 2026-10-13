-- Remove the unused savings goals module.
DROP TABLE IF EXISTS "saving_goal_contributions";
DROP TABLE IF EXISTS "saving_goals";
DROP TYPE IF EXISTS "SavingGoalStatus";

-- Store optional notes on monthly category budgets.
ALTER TABLE "budget_limits" ADD COLUMN "comment" VARCHAR(160);

-- Monthly recurring transaction definitions.
CREATE TABLE "recurring_transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "category_id" UUID,
    "amount" DECIMAL(19,4) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "note" VARCHAR(1000),
    "start_date" DATE NOT NULL,
    "day_of_month" INTEGER NOT NULL,
    "next_occurrence" DATE NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "recurring_transactions_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "transactions" ADD COLUMN "recurring_transaction_id" UUID;
ALTER TABLE "transactions" ADD COLUMN "occurrence_date" DATE;

CREATE INDEX "recurring_transactions_user_id_active_next_occurrence_idx"
ON "recurring_transactions"("user_id", "active", "next_occurrence");

CREATE UNIQUE INDEX "transactions_recurring_transaction_id_occurrence_date_key"
ON "transactions"("recurring_transaction_id", "occurrence_date");

ALTER TABLE "recurring_transactions"
ADD CONSTRAINT "recurring_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "recurring_transactions"
ADD CONSTRAINT "recurring_transactions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "recurring_transactions"
ADD CONSTRAINT "recurring_transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "transactions"
ADD CONSTRAINT "transactions_recurring_transaction_id_fkey" FOREIGN KEY ("recurring_transaction_id") REFERENCES "recurring_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
