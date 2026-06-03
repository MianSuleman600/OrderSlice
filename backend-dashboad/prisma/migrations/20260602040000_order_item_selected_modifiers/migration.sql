-- Persist the customer's selected recipe modifiers on each order line so that
-- inventory reserve == consume == actual usage (no modifier-driven stock drift).
-- Shape: Array<{ modifierId: string; quantity?: number }>.
ALTER TABLE "OrderItem" ADD COLUMN "selectedModifiers" JSONB;
