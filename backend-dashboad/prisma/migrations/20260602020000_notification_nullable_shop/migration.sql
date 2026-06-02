-- Make Notification.shopId nullable so platform-wide / system broadcasts can be
-- stored without being tied to a specific shop.

-- Drop the existing (NOT NULL) foreign key.
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_shopId_fkey";

-- Normalise any legacy empty-string shopIds to NULL before relaxing the column.
UPDATE "Notification" SET "shopId" = NULL WHERE "shopId" = '';

-- Relax the NOT NULL constraint.
ALTER TABLE "Notification" ALTER COLUMN "shopId" DROP NOT NULL;

-- Re-add the foreign key (still cascades on shop deletion).
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
