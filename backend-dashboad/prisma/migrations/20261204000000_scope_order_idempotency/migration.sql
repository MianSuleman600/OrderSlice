BEGIN;

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "idempotencyFingerprint" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Order_customerId_idempotencyKey_key"
  ON "Order" ("customerId", "idempotencyKey");

DROP INDEX IF EXISTS "Order_idempotencyKey_key";

COMMIT;
