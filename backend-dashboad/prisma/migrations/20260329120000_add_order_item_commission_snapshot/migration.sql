/*
  Snapshot manager-entered base price and admin commission separately on order items.
  Existing rows are backfilled with baseUnitPrice = unitPrice and commission = 0.
*/

ALTER TABLE "OrderItem"
ADD COLUMN "baseUnitPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "unitCommissionAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

UPDATE "OrderItem"
SET "baseUnitPrice" = "unitPrice"
WHERE "baseUnitPrice" = 0;

ALTER TABLE "OrderItem"
ALTER COLUMN "baseUnitPrice" DROP DEFAULT,
ALTER COLUMN "unitCommissionAmount" DROP DEFAULT;
