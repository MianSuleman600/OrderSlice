-- CreateEnum
CREATE TYPE "InventoryCategory" AS ENUM ('dough_flour', 'dairy', 'protein', 'seafood', 'produce_vegetable', 'produce_fruit', 'sauce_condiment', 'oil_fat', 'spice_herb', 'dry_goods', 'bakery', 'frozen', 'beverage_soft', 'beverage_juice', 'beverage_water', 'beverage_hot', 'packaging', 'disposable', 'cleaning', 'equipment_supply', 'other');

-- CreateEnum
CREATE TYPE "InventoryUnit" AS ENUM ('kg', 'g', 'lb', 'oz', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle', 'can', 'sachet', 'roll', 'sheet');

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "category" "InventoryCategory" NOT NULL,
    "unit" "InventoryUnit" NOT NULL,
    "currentStock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reorderPoint" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "parLevel" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costPerUnit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventoryItem_shopId_idx" ON "InventoryItem"("shopId");

-- CreateIndex
CREATE INDEX "InventoryItem_shopId_category_idx" ON "InventoryItem"("shopId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_shopId_sku_key" ON "InventoryItem"("shopId", "sku");

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
