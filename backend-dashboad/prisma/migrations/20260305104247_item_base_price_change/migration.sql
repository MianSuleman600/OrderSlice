/*
  Warnings:

  - You are about to drop the column `basePrice` on the `MenuItem` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[shopId,menuItemId,variantId]` on the table `Recipe` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sellingPrice` to the `MenuItem` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Recipe_shopId_menuItemId_key";

-- AlterTable
ALTER TABLE "MenuItem" DROP COLUMN "basePrice",
ADD COLUMN     "originalPrice" DECIMAL(12,2),
ADD COLUMN     "sellingPrice" DECIMAL(12,2) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_shopId_menuItemId_variantId_key" ON "Recipe"("shopId", "menuItemId", "variantId");
