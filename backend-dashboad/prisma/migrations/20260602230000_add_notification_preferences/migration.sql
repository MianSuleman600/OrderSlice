-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "notifyOrderUpdates" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Customer" ADD COLUMN "notifyPromotions" BOOLEAN NOT NULL DEFAULT true;
