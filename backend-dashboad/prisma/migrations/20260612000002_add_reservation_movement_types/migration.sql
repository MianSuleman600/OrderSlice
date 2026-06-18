-- Add reservation lifecycle values to InventoryMovementType enum.
-- These are required by the inventory reservation/release flow
-- (reserveOrderInventoryInTx, releaseReservedInventoryInTx).
--
-- NOTE: ALTER TYPE ... ADD VALUE cannot run inside an explicit transaction
-- in PostgreSQL versions prior to 12. Prisma wraps migrations in a
-- transaction by default, so we disable that here via the pragma below.
-- Postgres 12+ (used by Supabase) allows this inside a transaction,
-- but the pragma keeps it safe across all PG versions.

-- prisma-client-js: no_transaction

ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'reservation';
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'reservation_release';
