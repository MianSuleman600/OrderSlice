// src/core/helpers/shopGuard.ts
//
// DB-level ownership assertions. Call these INSIDE service functions,
// not in middleware — you call them once you know the record ID.
//
// FIX 9: assertCanRecordMovement added — enforces that only admin/owner
//        can create InventoryMovements, never a customer.

import { prisma }   from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { UserRole } from "../auth/auth.types.js";

// ─────────────────────────────────────────────────────────────────────────────
// assertShopActive
// ─────────────────────────────────────────────────────────────────────────────

export async function assertShopActive(shopId: string): Promise<void> {
  const shop = await prisma.shop.findUnique({
    where:  { id: shopId },
    select: { id: true, status: true },
  });
  if (!shop)                    throw new AppError("Shop not found", 404);
  if (shop.status !== "active") throw new AppError(`Shop is currently ${shop.status}`, 403);
}

// ─────────────────────────────────────────────────────────────────────────────
// assertBelongsToShop
//
// Prevents cross-tenant data access — owner A cannot read owner B's records
// by guessing UUIDs.
// ─────────────────────────────────────────────────────────────────────────────

type ShopScopedModel =
  | "category"
  | "menuItem"
  | "variant"
  | "inventoryItem"
  | "inventoryMovement"
  | "recipe"
  | "recipeIngredient"
  | "inventoryModifier"
  | "order"
  | "notification";

export async function assertBelongsToShop(
  model:  ShopScopedModel,
  id:     string,
  shopId: string,
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const record = await (prisma as any)[model].findUnique({
    where:  { id },
    select: { id: true, shopId: true },
  });
  if (!record)                  throw new AppError("Record not found", 404);
  if (record.shopId !== shopId) throw new AppError("Forbidden – record does not belong to this shop", 403);
}

// ─────────────────────────────────────────────────────────────────────────────
// assertCustomerOwnsOrder
// ─────────────────────────────────────────────────────────────────────────────

export async function assertCustomerOwnsOrder(
  orderId:    string,
  customerId: string,
): Promise<void> {
  const order = await prisma.order.findUnique({
    where:  { id: orderId },
    select: { id: true, customerId: true },
  });
  if (!order)                          throw new AppError("Order not found", 404);
  if (order.customerId !== customerId) throw new AppError("Forbidden – this is not your order", 403);
}

// ─────────────────────────────────────────────────────────────────────────────
// assertCanRecordMovement
//
// FIX 9: Enforces at the application level that only admin or owner can
// record inventory movements.  Customers must never reach this code path,
// but this guard makes the intent explicit and safe.
// ─────────────────────────────────────────────────────────────────────────────

export function assertCanRecordMovement(role: UserRole): void {
  if (role !== "admin" && role !== "owner") {
    throw new AppError("Forbidden – only admin or owner can record inventory movements", 403);
  }
}