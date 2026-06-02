-- Downgrade grace period support: keep the previous (higher) plan's limits
-- effective until gracePeriodUntil even after planId is changed to the lower plan.
ALTER TABLE "Subscription" ADD COLUMN "gracePeriodUntil" TIMESTAMP(3);
ALTER TABLE "Subscription" ADD COLUMN "gracePlanId" TEXT;
