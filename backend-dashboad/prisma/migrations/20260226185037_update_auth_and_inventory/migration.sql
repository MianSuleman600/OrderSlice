/*
  Warnings:

  - You are about to alter the column `currentStock` on the `InventoryItem` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(12,3)`.
  - You are about to alter the column `reorderPoint` on the `InventoryItem` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(12,3)`.
  - You are about to alter the column `parLevel` on the `InventoryItem` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(12,3)`.
  - You are about to alter the column `costPerUnit` on the `InventoryItem` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(12,4)`.
  - You are about to drop the column `email` on the `Profile` table. All the data in the column will be lost.
  - You are about to drop the column `closingTime` on the `ShopSettings` table. All the data in the column will be lost.
  - You are about to drop the column `isOpenNow` on the `ShopSettings` table. All the data in the column will be lost.
  - You are about to drop the column `openingTime` on the `ShopSettings` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[email]` on the table `Lead` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('purchase', 'consumption', 'waste', 'adjustment', 'return', 'transfer_in', 'transfer_out');

-- DropIndex
DROP INDEX "Invite_token_idx";

-- DropIndex
DROP INDEX "Profile_email_key";

-- DropIndex
DROP INDEX "Shop_leadId_idx";

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "leadTimeDays" INTEGER,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "supplierName" TEXT,
ALTER COLUMN "currentStock" SET DATA TYPE DECIMAL(12,3),
ALTER COLUMN "reorderPoint" SET DATA TYPE DECIMAL(12,3),
ALTER COLUMN "parLevel" SET DATA TYPE DECIMAL(12,3),
ALTER COLUMN "costPerUnit" SET DATA TYPE DECIMAL(12,4);

-- AlterTable
ALTER TABLE "Profile" DROP COLUMN "email";

-- AlterTable
ALTER TABLE "ShopSettings" DROP COLUMN "closingTime",
DROP COLUMN "isOpenNow",
DROP COLUMN "openingTime",
ADD COLUMN     "closingMinutes" INTEGER,
ADD COLUMN     "openingMinutes" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "passwordUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitCost" DECIMAL(12,4),
    "reason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventoryMovement_shopId_itemId_idx" ON "InventoryMovement"("shopId", "itemId");

-- CreateIndex
CREATE INDEX "InventoryMovement_shopId_createdAt_idx" ON "InventoryMovement"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_shopId_type_idx" ON "InventoryMovement"("shopId", "type");

-- CreateIndex
CREATE INDEX "InventoryItem_shopId_isActive_idx" ON "InventoryItem"("shopId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_email_key" ON "Lead"("email");

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
