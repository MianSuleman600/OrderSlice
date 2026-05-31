-- AlterEnum: Add new PaymentType values (safe, already done in prior migration if applied)
ALTER TYPE "PaymentType" ADD VALUE IF NOT EXISTS 'stripe';
ALTER TYPE "PaymentType" ADD VALUE IF NOT EXISTS 'jazzcash';
ALTER TYPE "PaymentType" ADD VALUE IF NOT EXISTS 'easypaisa';

-- Change default enabledPaymentMethods from ["cash","card"] to ["cash"]
ALTER TABLE "ShopSettings" ALTER COLUMN "enabledPaymentMethods" SET DEFAULT '["cash"]';
