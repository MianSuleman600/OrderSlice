/*
  Warnings:

  - You are about to drop the column `leadTimeDays` on the `InventoryItem` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `InventoryItem` table. All the data in the column will be lost.
  - You are about to drop the column `supplierName` on the `InventoryItem` table. All the data in the column will be lost.
  - You are about to drop the column `reason` on the `InventoryMovement` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "RecipeModifierType" AS ENUM ('add', 'remove', 'replace');

-- DropForeignKey
ALTER TABLE "InventoryMovement" DROP CONSTRAINT "InventoryMovement_itemId_fkey";

-- DropIndex
DROP INDEX "InventoryItem_shopId_isActive_idx";

-- DropIndex
DROP INDEX "InventoryMovement_shopId_createdAt_idx";

-- AlterTable
ALTER TABLE "InventoryItem" DROP COLUMN "leadTimeDays",
DROP COLUMN "notes",
DROP COLUMN "supplierName",
ADD COLUMN     "reservedStock" DECIMAL(14,4) NOT NULL DEFAULT 0,
ALTER COLUMN "currentStock" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "reorderPoint" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "parLevel" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "costPerUnit" SET DATA TYPE DECIMAL(14,4);

-- AlterTable
ALTER TABLE "InventoryMovement" DROP COLUMN "reason",
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "referenceId" TEXT,
ADD COLUMN     "referenceType" TEXT,
ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "unitCost" SET DATA TYPE DECIMAL(14,4);

-- CreateTable
CREATE TABLE "Recipe" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "variantKey" TEXT NOT NULL DEFAULT '',
    "yieldQuantity" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Recipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecipeIngredient" (
    "id" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "quantity" DECIMAL(12,4) NOT NULL,
    "unit" "InventoryUnit" NOT NULL,
    "wastageFactor" DECIMAL(4,2) NOT NULL DEFAULT 1.0,
    "isCritical" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RecipeIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryModifier" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "recipeId" TEXT,
    "name" TEXT NOT NULL,
    "type" "RecipeModifierType" NOT NULL,
    "inventoryItemId" TEXT,
    "oldInventoryItemId" TEXT,
    "newInventoryItemId" TEXT,
    "quantityDelta" DECIMAL(12,4) NOT NULL,
    "priceAdjustment" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryModifier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Recipe_shopId_idx" ON "Recipe"("shopId");

-- CreateIndex
CREATE INDEX "Recipe_menuItemId_idx" ON "Recipe"("menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_menuItemId_variantKey_version_key" ON "Recipe"("menuItemId", "variantKey", "version");

-- CreateIndex
CREATE INDEX "RecipeIngredient_recipeId_idx" ON "RecipeIngredient"("recipeId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_inventoryItemId_idx" ON "RecipeIngredient"("inventoryItemId");

-- CreateIndex
CREATE INDEX "InventoryModifier_shopId_idx" ON "InventoryModifier"("shopId");

-- CreateIndex
CREATE INDEX "InventoryModifier_recipeId_idx" ON "InventoryModifier"("recipeId");

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryModifier" ADD CONSTRAINT "InventoryModifier_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryModifier" ADD CONSTRAINT "InventoryModifier_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;
