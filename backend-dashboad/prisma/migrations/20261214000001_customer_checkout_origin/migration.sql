ALTER TABLE "Order" ADD COLUMN "customerCheckout" BOOLEAN NOT NULL DEFAULT false;

-- POS also accepts a customerId. Only customer checkout writes these markers.
UPDATE "Order" o SET "customerCheckout" = true
WHERE (o."customerId" IS NOT NULL AND (o."checkoutPhone" IS NOT NULL OR o."idempotencyFingerprint" IS NOT NULL))
   OR EXISTS (SELECT 1 FROM "HybridBillingOrder" b WHERE b."orderId" = o.id AND b."shopId" = o."shopId");
