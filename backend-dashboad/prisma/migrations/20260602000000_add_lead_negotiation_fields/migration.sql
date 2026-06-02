-- Add post-negotiation fields to Lead table for admin plan confirmation flow
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "finalPlanTier" "PlanTier";
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "finalAmount" DECIMAL(12,2);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "billingInterval" "BillingInterval";
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "negotiationNote" TEXT;
