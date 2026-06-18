// Reusable Prisma mock factory.
// Each test file calls createMockPrisma() to get a fresh, fully-typed stub.
// Import this BEFORE vi.mock to keep usage clean.

import { vi } from "vitest";

// A transaction client has the same shape as the main client
const makeTxClient = () => ({
  order:             { update: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
  inventoryItem:     { update: vi.fn() },
  inventoryMovement: { findMany: vi.fn(), updateMany: vi.fn() },
  notification:      { create: vi.fn(), deleteMany: vi.fn() },
});

export function createMockPrisma() {
  const txClient = makeTxClient();

  const $transaction = vi.fn(async (fn: (tx: ReturnType<typeof makeTxClient>) => Promise<unknown>) => {
    return fn(txClient);
  });

  return {
    $transaction,
    _tx: txClient, // expose for assertions in tests
    shop:              { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    order:             { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    inventoryItem:     { update: vi.fn() },
    inventoryMovement: { findMany: vi.fn(), updateMany: vi.fn() },
    notification:      { create: vi.fn(), deleteMany: vi.fn() },
    shopSettings:      { findUnique: vi.fn() },
    savedShop:         { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    menuItem:          { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    authAuditLog:      { deleteMany: vi.fn() },
    banner:            { findMany: vi.fn(), updateMany: vi.fn() },
    cart:              { findMany: vi.fn(), deleteMany: vi.fn() },
    cartItem:          { deleteMany: vi.fn() },
    subscription:      { updateMany: vi.fn() },
    adminAlert:        { deleteMany: vi.fn() },
    shopTable:         { findMany: vi.fn(), updateMany: vi.fn() },
    paymentTransaction:{ findMany: vi.fn() },
    profile:           { findUnique: vi.fn() },
    invite:            { updateMany: vi.fn() },
  };
}

export type MockPrisma = ReturnType<typeof createMockPrisma>;
