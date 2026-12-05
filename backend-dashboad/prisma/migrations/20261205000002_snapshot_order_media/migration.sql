ALTER TABLE "OrderItem" ADD COLUMN "imageKey" TEXT;

CREATE INDEX "OrderItem_imageKey_idx" ON "OrderItem"("imageKey");
CREATE INDEX "MediaAsset_status_deletedAt_idx" ON "MediaAsset"("status", "deletedAt");
