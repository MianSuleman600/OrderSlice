-- Create Plan table (replaces hardcoded plan-defaults.ts)
CREATE TABLE "Plan" (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    popular BOOLEAN NOT NULL DEFAULT false,
    priority INTEGER NOT NULL DEFAULT 0,
    "monthlyPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "yearlyPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lifetimePrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'PKR',
    "monthlyOrderLimit" INTEGER NOT NULL DEFAULT 50,
    "maxBanners" INTEGER NOT NULL DEFAULT 0,
    "maxMenuItems" INTEGER NOT NULL DEFAULT 0,
    "maxCategories" INTEGER NOT NULL DEFAULT 0,
    "maxInventoryItems" INTEGER NOT NULL DEFAULT 0,
    "maxOrdersPerDay" INTEGER NOT NULL DEFAULT 0,
    "maxTeamMembers" INTEGER NOT NULL DEFAULT 0,
    "pushNotifications" BOOLEAN NOT NULL DEFAULT false,
    "onlinePayments" BOOLEAN NOT NULL DEFAULT true,
    "advancedReports" BOOLEAN NOT NULL DEFAULT false,
    "loyaltyProgram" BOOLEAN NOT NULL DEFAULT false,
    "displayFeatures" JSONB NOT NULL DEFAULT '[]',
    "supportedGateways" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed the 3 default plans (matching current plan-defaults.ts)
INSERT INTO "Plan" (id, name, description, popular, priority,
    "monthlyPrice", "yearlyPrice", "lifetimePrice", currency,
    "monthlyOrderLimit", "maxBanners", "maxMenuItems", "maxCategories",
    "maxInventoryItems", "maxOrdersPerDay", "maxTeamMembers",
    "pushNotifications", "onlinePayments", "advancedReports", "loyaltyProgram",
    "displayFeatures", "supportedGateways")
VALUES
(
    'monthly', 'Monthly', 'Perfect for small restaurants starting online.',
    false, 0,
    1999, 0, 0, 'PKR',
    50, 3, 50, 10, 30, 50, 2,
    false, true, false, false,
    '[{"text":"Up to 50 menu items","included":true},{"text":"Up to 10 categories","included":true},{"text":"3 promotion banners","included":true},{"text":"30 inventory items","included":true},{"text":"50 orders per day","included":true},{"text":"Cash on Delivery","included":true},{"text":"JazzCash payments","included":true},{"text":"EasyPaisa payments","included":true}]',
    '["cash","jazzcash","easypaisa"]'
),
(
    'yearly', 'Yearly', 'Best for growing restaurants and high demand shops.',
    true, 1,
    0, 19990, 0, 'PKR',
    500, 10, 200, 30, 150, 500, 5,
    true, true, true, true,
    '[{"text":"Up to 200 menu items","included":true},{"text":"Up to 30 categories","included":true},{"text":"10 promotion banners","included":true},{"text":"150 inventory items","included":true},{"text":"500 orders per day","included":true},{"text":"Cash on Delivery","included":true},{"text":"JazzCash payments","included":true},{"text":"EasyPaisa payments","included":true},{"text":"Push notifications","included":true},{"text":"Online payments","included":true},{"text":"Loyalty program","included":true},{"text":"Advanced reports","included":true}]',
    '["cash","jazzcash","easypaisa"]'
),
(
    'lifetime', 'Lifetime', 'Unlimited access forever for high-volume businesses.',
    false, 2,
    0, 0, 49990, 'PKR',
    -1, -1, -1, -1, -1, -1, -1,
    true, true, true, true,
    '[{"text":"Unlimited menu items","included":true},{"text":"Unlimited categories","included":true},{"text":"Unlimited banners","included":true},{"text":"Unlimited inventory","included":true},{"text":"Unlimited orders","included":true},{"text":"Cash on Delivery","included":true},{"text":"JazzCash payments","included":true},{"text":"EasyPaisa payments","included":true},{"text":"Push notifications","included":true},{"text":"Online payments","included":true},{"text":"Loyalty program","included":true},{"text":"Advanced reports","included":true},{"text":"Multi-branch support","included":true},{"text":"API access","included":true}]',
    '["cash","jazzcash","easypaisa"]'
);

-- ── Subscription: planTier (enum) → planId (text FK) ──────────
ALTER TABLE "Subscription" ADD COLUMN "planId_new" TEXT NOT NULL DEFAULT 'monthly';
UPDATE "Subscription" SET "planId_new" = CAST("planTier" AS TEXT);
ALTER TABLE "Subscription" DROP COLUMN "planTier" CASCADE;
ALTER TABLE "Subscription" RENAME COLUMN "planId_new" TO "planId";
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"(id);

-- ── Lead: finalPlanTier (enum) → finalPlanId (text FK) ───────
ALTER TABLE "Lead" ADD COLUMN "finalPlanId" TEXT;
UPDATE "Lead" SET "finalPlanId" = CAST("finalPlanTier" AS TEXT) WHERE "finalPlanTier" IS NOT NULL;
ALTER TABLE "Lead" DROP COLUMN "finalPlanTier" CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_finalPlanId_fkey" FOREIGN KEY ("finalPlanId") REFERENCES "Plan"(id);

-- Make Lead.planId a proper FK
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "planId" TEXT;
UPDATE "Lead" SET "planId" = NULL WHERE "planId" = '';
DO $$ BEGIN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── PlanHistory: fromTier/toTier (enum) → fromPlanId/toPlanId (text FK) ───
-- Create table if it was never in a prior migration (shadow DB replay)
CREATE TABLE IF NOT EXISTS "PlanHistory" (
    "id"             TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "shopId"         TEXT NOT NULL,
    "fromTier"       "PlanTier",
    "toTier"         "PlanTier" NOT NULL DEFAULT 'basic',
    "reason"         "PlanChangeReason" NOT NULL DEFAULT 'correction',
    "changedBy"      TEXT,
    "note"           TEXT,
    "snapshot"       JSONB NOT NULL DEFAULT '{}',
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlanHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PlanHistory_shopId_createdAt_idx" ON "PlanHistory"("shopId", "createdAt");

ALTER TABLE "PlanHistory" ADD COLUMN IF NOT EXISTS "fromPlanId" TEXT;
UPDATE "PlanHistory" SET "fromPlanId" = CAST("fromTier" AS TEXT) WHERE "fromTier" IS NOT NULL;
ALTER TABLE "PlanHistory" DROP COLUMN "fromTier" CASCADE;

ALTER TABLE "PlanHistory" ADD COLUMN "toPlanId" TEXT NOT NULL DEFAULT 'monthly';
UPDATE "PlanHistory" SET "toPlanId" = CAST("toTier" AS TEXT);
ALTER TABLE "PlanHistory" DROP COLUMN "toTier" CASCADE;

ALTER TABLE "PlanHistory" ADD CONSTRAINT "PlanHistory_fromPlanId_fkey" FOREIGN KEY ("fromPlanId") REFERENCES "Plan"(id);
ALTER TABLE "PlanHistory" ADD CONSTRAINT "PlanHistory_toPlanId_fkey" FOREIGN KEY ("toPlanId") REFERENCES "Plan"(id);

-- ── Drop old PlanTier enum ────────────────────────────────────
DROP TYPE IF EXISTS "PlanTier";
