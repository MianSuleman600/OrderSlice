-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "avatarAssetId" TEXT;

-- AlterTable
ALTER TABLE "ShopProfile" ADD COLUMN     "bannerAssetId" TEXT,
ADD COLUMN     "logoAssetId" TEXT;

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "imageAssetId" TEXT;

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "imageAssetId" TEXT;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "imageAssetId" TEXT;

-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "imageAssetId" TEXT;

-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "imageAssetId" TEXT;

-- CreateIndex
CREATE INDEX "Profile_avatarAssetId_idx" ON "Profile"("avatarAssetId");

-- CreateIndex
CREATE INDEX "ShopProfile_logoAssetId_idx" ON "ShopProfile"("logoAssetId");

-- CreateIndex
CREATE INDEX "ShopProfile_bannerAssetId_idx" ON "ShopProfile"("bannerAssetId");

-- CreateIndex
CREATE INDEX "Category_imageAssetId_idx" ON "Category"("imageAssetId");

-- CreateIndex
CREATE INDEX "MenuItem_imageAssetId_idx" ON "MenuItem"("imageAssetId");

-- CreateIndex
CREATE INDEX "Notification_imageAssetId_idx" ON "Notification"("imageAssetId");

-- CreateIndex
CREATE INDEX "Banner_imageAssetId_idx" ON "Banner"("imageAssetId");

-- CreateIndex
CREATE INDEX "Deal_imageAssetId_idx" ON "Deal"("imageAssetId");

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_avatarAssetId_fkey" FOREIGN KEY ("avatarAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopProfile" ADD CONSTRAINT "ShopProfile_logoAssetId_fkey" FOREIGN KEY ("logoAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopProfile" ADD CONSTRAINT "ShopProfile_bannerAssetId_fkey" FOREIGN KEY ("bannerAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
