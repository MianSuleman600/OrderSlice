-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'ATTACHED', 'DELETED');

-- CreateEnum
CREATE TYPE "MediaOwnerType" AS ENUM ('SHOP', 'CUSTOMER', 'ADMIN');

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "ownerType" "MediaOwnerType" NOT NULL,
    "ownerId" TEXT NOT NULL,
    "folder" TEXT NOT NULL,
    "baseKey" TEXT NOT NULL,
    "widths" INTEGER[],
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "blurhash" TEXT,
    "hasJpegFallback" BOOLEAN NOT NULL DEFAULT false,
    "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
    "attachedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_baseKey_key" ON "MediaAsset"("baseKey");

-- CreateIndex
CREATE INDEX "MediaAsset_ownerType_ownerId_status_idx" ON "MediaAsset"("ownerType", "ownerId", "status");

-- CreateIndex
CREATE INDEX "MediaAsset_status_createdAt_idx" ON "MediaAsset"("status", "createdAt");

-- The backend accesses media metadata through Prisma.
ALTER TABLE "MediaAsset" ENABLE ROW LEVEL SECURITY;
