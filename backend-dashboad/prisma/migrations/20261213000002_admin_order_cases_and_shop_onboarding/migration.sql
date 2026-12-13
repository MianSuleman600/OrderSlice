CREATE TYPE "OrderCaseStatus" AS ENUM ('open', 'in_progress', 'resolved');

CREATE TABLE "OrderStatusEvent" (
  "id" BIGSERIAL PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
  "status" "OrderStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "OrderStatusEvent_orderId_id_idx" ON "OrderStatusEvent"("orderId", "id");

CREATE TABLE "OrderAdminCase" (
  "orderId" TEXT PRIMARY KEY REFERENCES "Order"("id") ON DELETE CASCADE,
  "status" "OrderCaseStatus" NOT NULL DEFAULT 'open',
  "assignedTo" TEXT,
  "followUpAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "OrderCaseEvent" (
  "id" BIGSERIAL PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "OrderAdminCase"("orderId") ON DELETE CASCADE,
  "actorId" TEXT NOT NULL,
  "actorName" TEXT NOT NULL,
  "note" TEXT,
  "changes" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "OrderCaseEvent_orderId_id_idx" ON "OrderCaseEvent"("orderId", "id");

CREATE TABLE "ShopOnboardingCheck" (
  "shopId" TEXT PRIMARY KEY REFERENCES "Shop"("id") ON DELETE CASCADE,
  "orderId" TEXT UNIQUE NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
  "verifiedBy" TEXT NOT NULL,
  "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "OrderStatusEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderAdminCase" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderCaseEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShopOnboardingCheck" ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.record_order_status_event() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public."OrderStatusEvent" ("orderId", "status", "createdAt")
    VALUES (NEW.id, NEW.status, NEW."createdAt");
  ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public."OrderStatusEvent" ("orderId", "status", "createdAt")
    VALUES (NEW.id, NEW.status, clock_timestamp() AT TIME ZONE 'UTC');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_order_status_event() FROM PUBLIC;
CREATE TRIGGER "Order_record_status_event"
AFTER INSERT OR UPDATE OF status ON "Order"
FOR EACH ROW EXECUTE FUNCTION public.record_order_status_event();
