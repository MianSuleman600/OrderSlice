-- ============================================================
-- Fix all missing columns and tables for the order placement &
-- shop dashboard to work correctly.
-- ============================================================

-- ── CARTITEM ──────────────────────────────────────────────────
ALTER TABLE "CartItem" ADD COLUMN IF NOT EXISTS "dealId" TEXT;
ALTER TABLE "CartItem" ADD COLUMN IF NOT EXISTS "dealSnapshot" JSONB;
CREATE INDEX IF NOT EXISTS "CartItem_dealId_idx" ON "CartItem"("dealId");

-- ── ORDER ─────────────────────────────────────────────────────
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "groupOrderId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "taxAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "baseTotalAmount" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "loyaltyDiscountAmount" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "loyaltyPointsUsed" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "Order_groupOrderId_idx" ON "Order"("groupOrderId");
CREATE INDEX IF NOT EXISTS "Order_shopId_status_idx" ON "Order"("shopId", "status");
CREATE INDEX IF NOT EXISTS "Order_shopId_createdAt_idx" ON "Order"("shopId", "createdAt");

-- ── SHOPSETTINGS ──────────────────────────────────────────────
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 50;
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "freeDeliveryMin" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- ── CUSTOMER ──────────────────────────────────────────────────
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastKnownLat" DECIMAL(10,8);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastKnownLng" DECIMAL(11,8);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastKnownCity" VARCHAR(100);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastKnownArea" VARCHAR(200);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastLocationSource" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastLocationAt" TIMESTAMP(3);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastLocationAccuracy" INTEGER;

-- ── NOTIFICATION ──────────────────────────────────────────────
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "deepLink" TEXT;
CREATE INDEX IF NOT EXISTS "Notification_customerId_idx" ON "Notification"("customerId");
CREATE INDEX IF NOT EXISTS "Notification_customerId_readAt_idx" ON "Notification"("customerId", "readAt");
DO $$ BEGIN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── GROUPORDER ────────────────────────────────────────────────
DO $$ BEGIN
    CREATE TYPE "GroupOrderStatus" AS ENUM ('active', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "GroupOrder" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "status" "GroupOrderStatus" NOT NULL DEFAULT 'active',
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GroupOrder_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "GroupOrder_customerId_idx" ON "GroupOrder"("customerId");
DO $$ BEGIN
    ALTER TABLE "GroupOrder" ADD CONSTRAINT "GroupOrder_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Add FK from Order to GroupOrder
DO $$ BEGIN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_groupOrderId_fkey"
        FOREIGN KEY ("groupOrderId") REFERENCES "GroupOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── SAVEDSHOP ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "SavedShop" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedShop_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SavedShop_customerId_shopId_key" ON "SavedShop"("customerId", "shopId");
CREATE INDEX IF NOT EXISTS "SavedShop_customerId_idx" ON "SavedShop"("customerId");
CREATE INDEX IF NOT EXISTS "SavedShop_shopId_idx" ON "SavedShop"("shopId");
DO $$ BEGIN
    ALTER TABLE "SavedShop" ADD CONSTRAINT "SavedShop_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
    ALTER TABLE "SavedShop" ADD CONSTRAINT "SavedShop_shopId_fkey"
        FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── DEVICETOKEN ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "DeviceToken" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'web',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeviceToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DeviceToken_customerId_token_key" ON "DeviceToken"("customerId", "token");
CREATE INDEX IF NOT EXISTS "DeviceToken_customerId_idx" ON "DeviceToken"("customerId");
DO $$ BEGIN
    ALTER TABLE "DeviceToken" ADD CONSTRAINT "DeviceToken_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── MISSING ENUM VALUES ───────────────────────────────────────
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'reservation';
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'reservation_release';

-- ── ENUMS NEEDED BY MISSING TABLES ────────────────────────────
DO $$ BEGIN
    CREATE TYPE "PlanTier" AS ENUM ('basic', 'pro', 'premium', 'custom');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "LoyaltyTxType" AS ENUM ('earn', 'redeem', 'expire', 'adjust');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "PlanChangeReason" AS ENUM ('admin_assigned', 'trial_started', 'trial_expired', 'upgrade', 'downgrade', 'grace_period', 'correction');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
