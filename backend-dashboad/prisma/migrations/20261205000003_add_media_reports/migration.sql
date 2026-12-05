CREATE TABLE "MediaReport" (
 "id" TEXT NOT NULL,
 "assetId" TEXT NOT NULL,
 "reporterId" TEXT NOT NULL,
 "reason" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "MediaReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MediaReport_createdAt_id_idx" ON "MediaReport"("createdAt", "id");
CREATE INDEX "MediaReport_assetId_idx" ON "MediaReport"("assetId");
ALTER TABLE "MediaReport" ENABLE ROW LEVEL SECURITY;
