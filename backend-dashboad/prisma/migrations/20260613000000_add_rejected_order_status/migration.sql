-- Migration: add_rejected_order_status
-- Adds a `rejected` value to the OrderStatus enum (shop owner refused the order)
-- and a `rejectionReason` column to Order so customers can see why.
--
-- PostgreSQL enums cannot add values inside a transaction on Postgres < 12.
-- Prisma runs this file in a transaction by default; the ALTER TYPE must come first
-- before any DML that references the new value.

-- Add new enum value (idempotent: succeeds silently if already present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'rejected'
      AND enumtypid = 'public."OrderStatus"'::regtype
  ) THEN
    ALTER TYPE "OrderStatus" ADD VALUE 'rejected' AFTER 'accepted';
  END IF;
END
$$;

-- Add rejectionReason column to Order (nullable — only set when status = rejected)
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
