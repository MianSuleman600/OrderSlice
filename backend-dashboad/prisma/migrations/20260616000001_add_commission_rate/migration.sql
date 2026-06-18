-- Create PlatformSettings if it was never added via a prior migration (shadow DB replay).
CREATE TABLE IF NOT EXISTS "PlatformSettings" (
    "id"                 TEXT NOT NULL,
    "emailNotifications" BOOLEAN NOT NULL DEFAULT true,
    "autoApproveShops"   BOOLEAN NOT NULL DEFAULT false,
    "updatedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy"          TEXT,
    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- Add commissionRate to PlatformSettings (default 5%)
ALTER TABLE "PlatformSettings" ADD COLUMN IF NOT EXISTS "commissionRate" DECIMAL(5,4) NOT NULL DEFAULT 0.05;
