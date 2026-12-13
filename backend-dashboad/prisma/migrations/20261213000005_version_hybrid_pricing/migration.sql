CREATE TABLE "HybridPricingPolicy" (
  "effectiveAt" TIMESTAMP(3) PRIMARY KEY,
  "monthlyFeePaisa" INTEGER NOT NULL CHECK ("monthlyFeePaisa" > 0),
  "orderFeePaisa" INTEGER NOT NULL CHECK ("orderFeePaisa" >= 0),
  "trialMonths" INTEGER NOT NULL CHECK ("trialMonths" BETWEEN 0 AND 3),
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "HybridPricingPolicy" ENABLE ROW LEVEL SECURITY;

INSERT INTO "HybridPricingPolicy" ("effectiveAt", "monthlyFeePaisa", "orderFeePaisa", "trialMonths")
SELECT '1970-01-01', ("monthlyPrice" * 100)::integer, 600, 1 FROM "Plan" WHERE id = 'hybrid';
-- Keep the original catalog row readable during a rolling deployment. New
-- billing and catalog readers derive all Hybrid prices from the policy.
