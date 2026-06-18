-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('requested', 'processing', 'succeeded', 'failed');

-- CreateTable
CREATE TABLE "Refund" (
    "id"            TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "shopId"        TEXT NOT NULL,
    "orderId"       TEXT,
    "amount"        DECIMAL(12,2) NOT NULL,
    "currency"      TEXT NOT NULL DEFAULT 'PKR',
    "reason"        TEXT NOT NULL,
    "status"        "RefundStatus" NOT NULL DEFAULT 'requested',
    "gatewayRefId"  TEXT,
    "notes"         TEXT,
    "processedAt"   TIMESTAMP(3),
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Refund_transactionId_idx" ON "Refund"("transactionId");

-- CreateIndex
CREATE INDEX "Refund_shopId_idx" ON "Refund"("shopId");

-- CreateIndex
CREATE INDEX "Refund_status_idx" ON "Refund"("status");

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_transactionId_fkey"
    FOREIGN KEY ("transactionId") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_shopId_fkey"
    FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
