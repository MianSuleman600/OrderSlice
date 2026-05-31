CREATE TYPE "BannerLinkType" AS ENUM ('menu_item', 'category', 'external', 'none');
CREATE TYPE "DayOfWeek" AS ENUM ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday');
CREATE TYPE "WeatherCondition" AS ENUM ('rainy', 'sunny', 'hot', 'cold');
CREATE TYPE "CustomerType" AS ENUM ('all', 'new', 'returning', 'vip');

CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "imageUrl" TEXT NOT NULL,
    "linkType" "BannerLinkType" NOT NULL DEFAULT 'none',
    "linkId" TEXT,
    "externalUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "targetDays" "DayOfWeek"[] NOT NULL DEFAULT ARRAY[]::"DayOfWeek"[],
    "targetWeather" "WeatherCondition"[] NOT NULL DEFAULT ARRAY[]::"WeatherCondition"[],
    "targetCustomerType" "CustomerType"[] NOT NULL DEFAULT ARRAY[]::"CustomerType"[],
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "hasCountdown" BOOLEAN NOT NULL DEFAULT false,
    "countdownEnd" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Banner_shopId_idx" ON "Banner"("shopId");
CREATE INDEX "Banner_shopId_isActive_idx" ON "Banner"("shopId", "isActive");
CREATE INDEX "Banner_shopId_priority_idx" ON "Banner"("shopId", "priority");
CREATE INDEX "Banner_shopId_linkType_idx" ON "Banner"("shopId", "linkType");

ALTER TABLE "Banner"
ADD CONSTRAINT "Banner_shopId_fkey"
FOREIGN KEY ("shopId") REFERENCES "Shop"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
