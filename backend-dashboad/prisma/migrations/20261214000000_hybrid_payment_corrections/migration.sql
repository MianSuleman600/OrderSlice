CREATE TABLE "HybridBillingPaymentCorrection" (
    "requestId" UUID NOT NULL,
    "shopId" TEXT NOT NULL,
    "paymentReference" TEXT NOT NULL,
    "previousAmountPaisa" INTEGER NOT NULL,
    "correctedAmountPaisa" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HybridBillingPaymentCorrection_pkey" PRIMARY KEY ("requestId"),
    CONSTRAINT "HybridBillingPaymentCorrection_amounts_check" CHECK (
        "previousAmountPaisa" BETWEEN 0 AND 100000000 AND
        "correctedAmountPaisa" BETWEEN 0 AND 100000000 AND
        "previousAmountPaisa" <> "correctedAmountPaisa"
    ),
    CONSTRAINT "HybridBillingPaymentCorrection_reason_check" CHECK (char_length(btrim("reason")) BETWEEN 1 AND 500),
    CONSTRAINT "HybridBillingPaymentCorrection_shopId_paymentReference_fkey" FOREIGN KEY ("shopId", "paymentReference")
        REFERENCES "HybridBillingPayment"("shopId", "reference") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "HybridBillingPaymentCorrection_shopId_paymentReference_idx"
    ON "HybridBillingPaymentCorrection"("shopId", "paymentReference");

ALTER TABLE "HybridBillingPaymentCorrection" ENABLE ROW LEVEL SECURITY;
