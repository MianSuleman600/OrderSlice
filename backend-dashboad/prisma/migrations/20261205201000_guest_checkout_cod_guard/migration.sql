BEGIN;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "checkoutPhone" TEXT,
ADD COLUMN     "isCustomerNoShow" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "needsShopConfirmation" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "GuestCustomerSession" (
    "tokenDigest" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestCustomerSession_pkey" PRIMARY KEY ("tokenDigest")
);

-- CreateIndex
CREATE UNIQUE INDEX "GuestCustomerSession_userId_key" ON "GuestCustomerSession"("userId");

-- CreateIndex
CREATE INDEX "GuestCustomerSession_expiresAt_idx" ON "GuestCustomerSession"("expiresAt");

-- CreateIndex
CREATE INDEX "Order_checkoutPhone_paymentType_status_idx" ON "Order"("checkoutPhone", "paymentType", "status");

-- AddForeignKey
ALTER TABLE "GuestCustomerSession" ADD CONSTRAINT "GuestCustomerSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GuestCustomerSession" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "GuestCustomerSession" FROM anon, authenticated;

-- Only normalized phone snapshots created by guarded customer checkout participate.
CREATE UNIQUE INDEX "Order_active_cod_phone_key" ON "Order" ("checkoutPhone")
WHERE "checkoutPhone" IS NOT NULL AND "paymentType" = 'cash'
  AND "orderType" IN ('delivery', 'online')
  AND "status" NOT IN ('delivered', 'cancelled', 'rejected');

COMMIT;
