/*
  Warnings:

  - A unique constraint covering the columns `[shopId,referenceId]` on the table `InventoryMovement` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "InventoryMovement_shopId_referenceId_key" ON "InventoryMovement"("shopId", "referenceId");
