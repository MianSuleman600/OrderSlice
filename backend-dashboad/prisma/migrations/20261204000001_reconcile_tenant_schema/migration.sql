-- Bring tracked migrations up to date with the tables and columns used by the application.
-- Existing deployments may have received some of these objects through schema provisioning.
BEGIN;

DO $$
BEGIN
  IF to_regtype('"TableStatus"') IS NULL THEN
    CREATE TYPE "TableStatus" AS ENUM ('available', 'occupied', 'reserved', 'maintenance');
  END IF;
END $$;

ALTER TYPE "BillingInterval" ADD VALUE IF NOT EXISTS 'lifetime';

CREATE TABLE IF NOT EXISTS "ShopTable" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "tableNumber" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 4,
    "section" TEXT NOT NULL DEFAULT 'Indoor',
    "status" "TableStatus" NOT NULL DEFAULT 'available',
    "qrCode" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopTable_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ShopDeviceToken" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'web',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopDeviceToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Deal" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "dealPrice" DECIMAL(12,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DealItem" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "variantId" TEXT,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "DealItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CustomerLoyaltyAccount" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "pointsBalance" INTEGER NOT NULL DEFAULT 0,
    "totalEarned" INTEGER NOT NULL DEFAULT 0,
    "totalRedeemed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerLoyaltyAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "LoyaltyTransaction" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "type" "LoyaltyTxType" NOT NULL,
    "points" INTEGER NOT NULL,
    "orderId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoyaltyTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AuthAuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "userId" TEXT,
    "shopId" TEXT,
    "email" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Review" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "tableId" TEXT;

UPDATE "Subscription"
SET "currentPeriodStart" = "createdAt"
WHERE "currentPeriodStart" IS NULL;

ALTER TABLE "Subscription"
  ALTER COLUMN "currentPeriodStart" SET NOT NULL,
  ADD COLUMN IF NOT EXISTS "billingCycleStart" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "maxBanners" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxMenuItems" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxCategories" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxInventoryItems" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxOrdersPerDay" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxTeamMembers" INTEGER,
  ADD COLUMN IF NOT EXISTS "featurePushNotifications" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "featureOnlinePayments" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "featureAdvancedReports" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "featureLoyaltyProgram" BOOLEAN;

UPDATE "Subscription"
SET "billingCycleStart" = "currentPeriodStart"
WHERE "billingCycleStart" IS NULL;

ALTER TABLE "Subscription"
  ALTER COLUMN "billingCycleStart" SET DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN "billingCycleStart" SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = '"Subscription"'::regclass AND attname = 'orderCount' AND NOT attisdropped
  ) THEN
    ALTER TABLE "Subscription" ADD COLUMN "orderCount" INTEGER NOT NULL DEFAULT 0;
    UPDATE "Subscription" AS subscription
    SET "orderCount" = counts.total
    FROM (
      SELECT current_subscription."id", COUNT(*)::INTEGER AS total
      FROM "Subscription" AS current_subscription
      JOIN "Order" AS placed_order
        ON placed_order."shopId" = current_subscription."shopId"
       AND placed_order."createdAt" >= current_subscription."billingCycleStart"
      GROUP BY current_subscription."id"
    ) AS counts
    WHERE counts."id" = subscription."id";
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ShopTable_shopId_status_idx" ON "ShopTable"("shopId", "status");
CREATE INDEX IF NOT EXISTS "ShopTable_shopId_section_idx" ON "ShopTable"("shopId", "section");
CREATE UNIQUE INDEX IF NOT EXISTS "ShopTable_shopId_section_tableNumber_key" ON "ShopTable"("shopId", "section", "tableNumber");
CREATE INDEX IF NOT EXISTS "ShopDeviceToken_shopId_idx" ON "ShopDeviceToken"("shopId");
CREATE UNIQUE INDEX IF NOT EXISTS "ShopDeviceToken_shopId_token_key" ON "ShopDeviceToken"("shopId", "token");
CREATE INDEX IF NOT EXISTS "Deal_shopId_idx" ON "Deal"("shopId");
CREATE INDEX IF NOT EXISTS "Deal_shopId_isActive_idx" ON "Deal"("shopId", "isActive");
CREATE INDEX IF NOT EXISTS "DealItem_dealId_idx" ON "DealItem"("dealId");
CREATE UNIQUE INDEX IF NOT EXISTS "DealItem_dealId_menuItemId_variantId_key" ON "DealItem"("dealId", "menuItemId", "variantId");
CREATE INDEX IF NOT EXISTS "CustomerLoyaltyAccount_shopId_idx" ON "CustomerLoyaltyAccount"("shopId");
CREATE UNIQUE INDEX IF NOT EXISTS "CustomerLoyaltyAccount_customerId_shopId_key" ON "CustomerLoyaltyAccount"("customerId", "shopId");
CREATE INDEX IF NOT EXISTS "LoyaltyTransaction_accountId_idx" ON "LoyaltyTransaction"("accountId");
CREATE INDEX IF NOT EXISTS "LoyaltyTransaction_orderId_idx" ON "LoyaltyTransaction"("orderId");
CREATE INDEX IF NOT EXISTS "AuthAuditLog_action_idx" ON "AuthAuditLog"("action");
CREATE INDEX IF NOT EXISTS "AuthAuditLog_userId_idx" ON "AuthAuditLog"("userId");
CREATE INDEX IF NOT EXISTS "AuthAuditLog_shopId_idx" ON "AuthAuditLog"("shopId");
CREATE INDEX IF NOT EXISTS "AuthAuditLog_createdAt_idx" ON "AuthAuditLog"("createdAt");
CREATE INDEX IF NOT EXISTS "Review_shopId_idx" ON "Review"("shopId");
CREATE UNIQUE INDEX IF NOT EXISTS "Review_orderId_customerId_key" ON "Review"("orderId", "customerId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"ShopTable"'::regclass AND conname = 'ShopTable_shopId_fkey'
  ) THEN
    ALTER TABLE "ShopTable" ADD CONSTRAINT "ShopTable_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"Order"'::regclass AND conname = 'Order_tableId_fkey'
  ) THEN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "ShopTable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"ShopDeviceToken"'::regclass AND conname = 'ShopDeviceToken_shopId_fkey'
  ) THEN
    ALTER TABLE "ShopDeviceToken" ADD CONSTRAINT "ShopDeviceToken_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"Deal"'::regclass AND conname = 'Deal_shopId_fkey'
  ) THEN
    ALTER TABLE "Deal" ADD CONSTRAINT "Deal_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"DealItem"'::regclass AND conname = 'DealItem_dealId_fkey'
  ) THEN
    ALTER TABLE "DealItem" ADD CONSTRAINT "DealItem_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"DealItem"'::regclass AND conname = 'DealItem_menuItemId_fkey'
  ) THEN
    ALTER TABLE "DealItem" ADD CONSTRAINT "DealItem_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"DealItem"'::regclass AND conname = 'DealItem_variantId_fkey'
  ) THEN
    ALTER TABLE "DealItem" ADD CONSTRAINT "DealItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"CustomerLoyaltyAccount"'::regclass AND conname = 'CustomerLoyaltyAccount_customerId_fkey'
  ) THEN
    ALTER TABLE "CustomerLoyaltyAccount" ADD CONSTRAINT "CustomerLoyaltyAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"CustomerLoyaltyAccount"'::regclass AND conname = 'CustomerLoyaltyAccount_shopId_fkey'
  ) THEN
    ALTER TABLE "CustomerLoyaltyAccount" ADD CONSTRAINT "CustomerLoyaltyAccount_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"LoyaltyTransaction"'::regclass AND conname = 'LoyaltyTransaction_accountId_fkey'
  ) THEN
    ALTER TABLE "LoyaltyTransaction" ADD CONSTRAINT "LoyaltyTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerLoyaltyAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"Review"'::regclass AND conname = 'Review_orderId_fkey'
  ) THEN
    ALTER TABLE "Review" ADD CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"Review"'::regclass AND conname = 'Review_shopId_fkey'
  ) THEN
    ALTER TABLE "Review" ADD CONSTRAINT "Review_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = '"Review"'::regclass AND conname = 'Review_customerId_fkey'
  ) THEN
    ALTER TABLE "Review" ADD CONSTRAINT "Review_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "ShopTable" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShopDeviceToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Deal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DealItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomerLoyaltyAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LoyaltyTransaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuthAuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Review" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ModifierGroup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Modifier" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Refund" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlatformSettings" ENABLE ROW LEVEL SECURITY;

COMMIT;
