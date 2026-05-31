CREATE TYPE "public"."AdminAlertType" AS ENUM ('stuck_order', 'low_stock', 'orders_paused');
CREATE TYPE "public"."AdminAlertSeverity" AS ENUM ('medium', 'high');
CREATE TYPE "public"."AdminAlertStatus" AS ENUM ('open', 'acknowledged', 'resolved');

CREATE TABLE "public"."AdminAlert" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "type" "public"."AdminAlertType" NOT NULL,
  "severity" "public"."AdminAlertSeverity" NOT NULL,
  "status" "public"."AdminAlertStatus" NOT NULL DEFAULT 'open',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "sourceRefId" TEXT,
  "sourceRefType" TEXT,
  "metadata" JSONB,
  "firstTriggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastTriggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acknowledgedAt" TIMESTAMP(3),
  "acknowledgedById" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AdminAlert_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminAlert_shopId_idx" ON "public"."AdminAlert"("shopId");
CREATE INDEX "AdminAlert_status_severity_lastTriggeredAt_idx" ON "public"."AdminAlert"("status", "severity", "lastTriggeredAt");
CREATE INDEX "AdminAlert_type_shopId_idx" ON "public"."AdminAlert"("type", "shopId");
CREATE INDEX "AdminAlert_sourceRefType_sourceRefId_idx" ON "public"."AdminAlert"("sourceRefType", "sourceRefId");

ALTER TABLE "public"."AdminAlert"
  ADD CONSTRAINT "AdminAlert_shopId_fkey"
  FOREIGN KEY ("shopId") REFERENCES "public"."Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."AdminAlert"
  ADD CONSTRAINT "AdminAlert_acknowledgedById_fkey"
  FOREIGN KEY ("acknowledgedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;