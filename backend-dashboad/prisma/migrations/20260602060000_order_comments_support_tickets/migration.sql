-- Order comments (persisted; replaces dashboard localStorage mock)
CREATE TYPE "OrderCommentAuthor" AS ENUM ('shop', 'customer');

CREATE TABLE "OrderComment" (
  "id"         TEXT NOT NULL,
  "shopId"     TEXT NOT NULL,
  "orderId"    TEXT NOT NULL,
  "authorType" "OrderCommentAuthor" NOT NULL,
  "authorName" TEXT,
  "message"    TEXT NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderComment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderComment_shopId_idx" ON "OrderComment"("shopId");
CREATE INDEX "OrderComment_orderId_idx" ON "OrderComment"("orderId");
CREATE INDEX "OrderComment_orderId_createdAt_idx" ON "OrderComment"("orderId", "createdAt");

ALTER TABLE "OrderComment" ADD CONSTRAINT "OrderComment_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderComment" ADD CONSTRAINT "OrderComment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Support tickets (first-class; replaces tickets faked on Notification table)
CREATE TYPE "SupportTicketStatus" AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE "SupportTicketPriority" AS ENUM ('low', 'medium', 'high');

CREATE TABLE "SupportTicket" (
  "id"             TEXT NOT NULL,
  "shopId"         TEXT NOT NULL,
  "subject"        TEXT NOT NULL,
  "description"    TEXT NOT NULL,
  "category"       TEXT NOT NULL DEFAULT 'other',
  "priority"       "SupportTicketPriority" NOT NULL DEFAULT 'medium',
  "status"         "SupportTicketStatus" NOT NULL DEFAULT 'open',
  "relatedOrderId" TEXT,
  "responseCount"  INTEGER NOT NULL DEFAULT 0,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "resolvedAt"     TIMESTAMP(3),
  CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SupportTicket_shopId_idx" ON "SupportTicket"("shopId");
CREATE INDEX "SupportTicket_shopId_status_idx" ON "SupportTicket"("shopId", "status");
CREATE INDEX "SupportTicket_shopId_createdAt_idx" ON "SupportTicket"("shopId", "createdAt");

ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
