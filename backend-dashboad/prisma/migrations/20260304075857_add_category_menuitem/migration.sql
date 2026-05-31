/*
  Warnings:

  - You are about to drop the column `variantKey` on the `Recipe` table. All the data in the column will be lost.
  - You are about to drop the column `version` on the `Recipe` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[variantId]` on the table `Recipe` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[shopId,menuItemId]` on the table `Recipe` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `shopId` to the `RecipeIngredient` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ItemBadge" AS ENUM ('featured', 'bestseller', 'new');

-- DropIndex
DROP INDEX "InventoryMovement_shopId_referenceId_key";

-- DropIndex
DROP INDEX "Recipe_menuItemId_variantKey_version_key";

-- AlterTable
ALTER TABLE "Recipe" DROP COLUMN "variantKey",
DROP COLUMN "version",
ADD COLUMN     "instructions" TEXT,
ADD COLUMN     "internalNotes" TEXT,
ADD COLUMN     "prepTimeMinutes" INTEGER,
ADD COLUMN     "variantId" TEXT;

-- AlterTable
ALTER TABLE "RecipeIngredient" ADD COLUMN     "shopId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "displayPrepTime" INTEGER NOT NULL DEFAULT 20,
    "displayPriority" INTEGER NOT NULL DEFAULT 0,
    "itemBadge" "ItemBadge",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "hasVariants" BOOLEAN NOT NULL DEFAULT false,
    "basePrice" DECIMAL(12,2),
    "trackInventory" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Variant" (
    "id" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "sizeName" TEXT NOT NULL,
    "sellingPrice" DECIMAL(12,2) NOT NULL,
    "originalPrice" DECIMAL(12,2),
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Category_shopId_idx" ON "Category"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_shopId_name_key" ON "Category"("shopId", "name");

-- CreateIndex
CREATE INDEX "MenuItem_shopId_idx" ON "MenuItem"("shopId");

-- CreateIndex
CREATE INDEX "MenuItem_shopId_categoryId_idx" ON "MenuItem"("shopId", "categoryId");

-- CreateIndex
CREATE INDEX "MenuItem_shopId_isActive_idx" ON "MenuItem"("shopId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_shopId_categoryId_name_key" ON "MenuItem"("shopId", "categoryId", "name");

-- CreateIndex
CREATE INDEX "Variant_menuItemId_idx" ON "Variant"("menuItemId");

-- CreateIndex
CREATE INDEX "Variant_shopId_idx" ON "Variant"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "Variant_menuItemId_sizeName_key" ON "Variant"("menuItemId", "sizeName");

-- CreateIndex
CREATE INDEX "InventoryItem_shopId_isActive_idx" ON "InventoryItem"("shopId", "isActive");

-- CreateIndex
CREATE INDEX "InventoryMovement_shopId_referenceId_idx" ON "InventoryMovement"("shopId", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_variantId_key" ON "Recipe"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_shopId_menuItemId_key" ON "Recipe"("shopId", "menuItemId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_shopId_inventoryItemId_idx" ON "RecipeIngredient"("shopId", "inventoryItemId");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
