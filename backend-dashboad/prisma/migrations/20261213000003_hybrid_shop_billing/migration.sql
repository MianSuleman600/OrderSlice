CREATE TABLE "HybridBillingAccount" (
  "shopId" TEXT PRIMARY KEY REFERENCES "Shop"("id") ON DELETE RESTRICT,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "trialEndsAt" TIMESTAMP(3),
  "stopAt" TIMESTAMP(3),
  CHECK ("trialEndsAt" IS NULL OR "trialEndsAt" > "startedAt"),
  CHECK ("stopAt" IS NULL OR "stopAt" >= "startedAt")
);

CREATE TABLE "HybridBillingCycle" (
  "shopId" TEXT NOT NULL REFERENCES "HybridBillingAccount"("shopId") ON DELETE RESTRICT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "feePaisa" INTEGER NOT NULL CHECK ("feePaisa" > 0),
  PRIMARY KEY ("shopId", "startsAt"),
  CHECK ("endsAt" > "startsAt")
);

CREATE TABLE "HybridBillingPayment" (
  "shopId" TEXT NOT NULL REFERENCES "HybridBillingAccount"("shopId") ON DELETE RESTRICT,
  "reference" TEXT NOT NULL,
  "amountPaisa" INTEGER NOT NULL CHECK ("amountPaisa" > 0),
  "recordedBy" TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("shopId", "reference")
);

CREATE TABLE "HybridBillingOrder" (
  "orderId" TEXT PRIMARY KEY REFERENCES "Order"("id") ON DELETE RESTRICT,
  "shopId" TEXT NOT NULL REFERENCES "HybridBillingAccount"("shopId") ON DELETE RESTRICT,
  "feePaisa" INTEGER NOT NULL CHECK ("feePaisa" >= 0),
  "cashRefundReference" TEXT,
  "cashRefundedAt" TIMESTAMP(3)
);

CREATE INDEX "HybridBillingOrder_shopId_idx" ON "HybridBillingOrder" ("shopId");
CREATE INDEX "Refund_orderId_idx" ON "Refund" ("orderId");
ALTER TABLE "HybridBillingAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HybridBillingCycle" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HybridBillingPayment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HybridBillingOrder" ENABLE ROW LEVEL SECURITY;

INSERT INTO "Plan" (
  id, name, description, popular, priority, "monthlyPrice", currency,
  "monthlyOrderLimit", "maxBanners", "maxMenuItems", "maxCategories", "maxInventoryItems",
  "maxOrdersPerDay", "maxTeamMembers", "onlinePayments", "displayFeatures", "supportedGateways", "updatedAt"
) VALUES (
  'hybrid', 'Monthly Hybrid', 'Fixed monthly subscription plus Rs 6 per completed online order.',
  true, -1, 1399, 'PKR', -1, 3, 50, 10, 30, -1, 2, true,
  '[{"text":"Rs 6 per completed online order","included":true},{"text":"No fee on cancelled or fully refunded orders","included":true},{"text":"Keep your POS and delivery setup","included":true}]'::jsonb,
  '["cash","jazzcash","easypaisa"]'::jsonb, CURRENT_TIMESTAMP
);
