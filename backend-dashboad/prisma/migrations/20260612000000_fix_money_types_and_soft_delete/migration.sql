-- Migration: fix_money_types_and_soft_delete
-- Fixes two audit findings:
--   1. Float → Decimal(12,2) for all monetary columns to prevent rounding errors
--   2. Add Order.deletedAt for FBR-compliant soft archiving (never hard-delete financial records)

-- ── Order monetary fields ────────────────────────────────────────────────────
ALTER TABLE "Order"
  ALTER COLUMN "taxAmount"   TYPE DECIMAL(12,2) USING "taxAmount"::DECIMAL(12,2),
  ALTER COLUMN "deliveryFee" TYPE DECIMAL(12,2) USING "deliveryFee"::DECIMAL(12,2),
  ALTER COLUMN "platformFee" TYPE DECIMAL(12,2) USING "platformFee"::DECIMAL(12,2);

-- Soft-delete column: set this instead of hard-deleting orders
ALTER TABLE "Order" ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "Order_deletedAt_idx" ON "Order"("deletedAt");

-- ── GroupOrder monetary fields ───────────────────────────────────────────────
ALTER TABLE "GroupOrder"
  ALTER COLUMN "totalAmount" TYPE DECIMAL(12,2) USING "totalAmount"::DECIMAL(12,2);

-- ── ShopSettings monetary fields ─────────────────────────────────────────────
ALTER TABLE "ShopSettings"
  ALTER COLUMN "minOrderAmount"         TYPE DECIMAL(12,2) USING "minOrderAmount"::DECIMAL(12,2),
  ALTER COLUMN "loyaltyMinOrderValue"   TYPE DECIMAL(12,2) USING "loyaltyMinOrderValue"::DECIMAL(12,2),
  ALTER COLUMN "pointsRedemptionValue"  TYPE DECIMAL(12,2) USING "pointsRedemptionValue"::DECIMAL(12,2),
  ALTER COLUMN "deliveryFee"            TYPE DECIMAL(12,2) USING "deliveryFee"::DECIMAL(12,2),
  ALTER COLUMN "freeDeliveryMin"        TYPE DECIMAL(12,2) USING "freeDeliveryMin"::DECIMAL(12,2);

-- ── PlatformPaymentSettings monetary fields ───────────────────────────────────
ALTER TABLE "PlatformPaymentSettings"
  ALTER COLUMN "payoutThreshold" TYPE DECIMAL(12,2) USING "payoutThreshold"::DECIMAL(12,2);

-- ── Soft-delete for Shop and MenuItem ────────────────────────────────────────
-- Allows reversible deactivation without destroying vendor/menu data.
ALTER TABLE "Shop" ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "Shop_deletedAt_idx" ON "Shop"("deletedAt");

ALTER TABLE "MenuItem" ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "MenuItem_deletedAt_idx" ON "MenuItem"("deletedAt");
