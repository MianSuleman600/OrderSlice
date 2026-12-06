BEGIN;

-- CreateEnum
CREATE TYPE "DeliveryZoneLevel" AS ENUM ('DISTRICT', 'TOWN', 'AREA');

-- AlterTable
ALTER TABLE "CustomerAddress" ADD COLUMN     "isForSomeoneElse" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "landmark" TEXT,
ADD COLUMN     "recipientName" TEXT,
ADD COLUMN     "recipientPhone" TEXT,
ADD COLUMN     "zoneId" TEXT;

-- AlterTable
ALTER TABLE "ShopProfile" ADD COLUMN     "zoneId" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryAddressText" TEXT,
ADD COLUMN     "deliveryLandmark" TEXT,
ADD COLUMN     "deliveryLat" DOUBLE PRECISION,
ADD COLUMN     "deliveryLng" DOUBLE PRECISION,
ADD COLUMN     "deliveryZoneId" TEXT,
ADD COLUMN     "recipientName" TEXT,
ADD COLUMN     "recipientPhone" TEXT;

-- CreateTable
CREATE TABLE "DeliveryZone" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameUr" TEXT,
    "slug" TEXT NOT NULL,
    "level" "DeliveryZoneLevel" NOT NULL,
    "parentId" TEXT,
    "centerLat" DOUBLE PRECISION,
    "centerLng" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryZone_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryZone_slug_key" ON "DeliveryZone"("slug");

-- CreateIndex
CREATE INDEX "DeliveryZone_parentId_idx" ON "DeliveryZone"("parentId");

-- CreateIndex
CREATE INDEX "DeliveryZone_isActive_idx" ON "DeliveryZone"("isActive");

-- CreateIndex
CREATE INDEX "CustomerAddress_zoneId_idx" ON "CustomerAddress"("zoneId");

-- CreateIndex
CREATE INDEX "ShopProfile_zoneId_idx" ON "ShopProfile"("zoneId");

-- CreateIndex
CREATE INDEX "ShopSettings_latitude_idx" ON "ShopSettings"("latitude");

-- CreateIndex
CREATE INDEX "ShopSettings_longitude_idx" ON "ShopSettings"("longitude");

-- CreateIndex
CREATE INDEX "Order_deliveryZoneId_idx" ON "Order"("deliveryZoneId");

-- AddForeignKey
ALTER TABLE "DeliveryZone" ADD CONSTRAINT "DeliveryZone_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "DeliveryZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "CustomerAddress_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "DeliveryZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopProfile" ADD CONSTRAINT "ShopProfile_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "DeliveryZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "DeliveryZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DeliveryZone" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "DeliveryZone" FROM anon, authenticated;

COMMIT;
