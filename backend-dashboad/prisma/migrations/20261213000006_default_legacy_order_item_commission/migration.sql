-- New orders track platform charges separately from historical item commissions.
ALTER TABLE "OrderItem" ALTER COLUMN "unitCommissionAmount" SET DEFAULT 0;
