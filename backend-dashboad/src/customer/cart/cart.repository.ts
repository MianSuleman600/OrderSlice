// src/customer/cart/cart.repository.ts
//
// Data-access layer for customer cart management.

import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

function modifierKey(value: unknown) {
  if (!Array.isArray(value)) return "[]";
  return JSON.stringify(value.map(({ groupId, optionId }) => JSON.stringify([groupId, optionId])).sort());
}

const cartInclude = {
  shop: {
    select: {
      id: true,
      isAcceptingOrders: true,
      profile:  { select: { shopName: true, logoUrl: true, slug: true } },
      settings: {
        select: {
          minOrderAmount: true,
          avgPrepTimeMins: true,
          enabledPaymentMethods: true,
          deliveryFee: true,
          freeDeliveryMin: true,
          taxRate: true,
        },
      },
    },
  },
  items: { orderBy: { createdAt: "asc" as const } },
} as const;

export const CartRepository = {
  async findByCustomer(customerId: string) {
    return prisma.cart.findUnique({
      where:   { customerId },
      include: cartInclude,
    });
  },

  async findByCustomerSimple(customerId: string) {
    return prisma.cart.findUnique({ where: { customerId } });
  },

  async findShop(shopId: string) {
    return prisma.shop.findUnique({
      where:  { id: shopId, deletedAt: null },
      select: {
        status: true,
        isAcceptingOrders: true,
        settings: { select: { openingMinutes: true, closingMinutes: true, timezone: true, allowPreOrders: true, latitude: true, longitude: true, serviceRadiusKm: true } },
      },
    });
  },

  /** Server-side menu item lookup, scoped to the shop. Source of truth for price/name. */
  async findMenuItem(shopId: string, menuItemId: string) {
    return prisma.menuItem.findFirst({
      where:  { id: menuItemId, shopId },
      select: { id: true, name: true, isActive: true, deletedAt: true, hasVariants: true, sellingPrice: true },
    });
  },

  /** Variant lookup, scoped to the shop + parent menu item. */
  async findVariant(shopId: string, menuItemId: string, variantId: string) {
    return prisma.variant.findFirst({
      where:  { id: variantId, menuItemId, shopId },
      select: { id: true, sizeName: true, isAvailable: true, sellingPrice: true },
    });
  },

  /** Loads all active modifier groups + available options for a menu item. Used to
   *  validate and price customer modifier selections server-side. */
  async findMenuItemModifierGroups(shopId: string, menuItemId: string) {
    return prisma.modifierGroup.findMany({
      where:   { shopId, menuItemId, isActive: true },
      select: {
        id:         true,
        name:       true,
        isRequired: true,
        minSelect:  true,
        maxSelect:  true,
        options: {
          select: { id: true, name: true, priceAdjustment: true, isAvailable: true },
        },
      },
    });
  },

  async deleteCart(cartId: string) {
    return prisma.cart.delete({ where: { id: cartId } });
  },

  async findDeal(shopId: string, dealId: string) {
    return prisma.deal.findFirst({
      where: { id: dealId, shopId, isActive: true },
      select: { id: true, title: true, dealPrice: true },
    });
  },

  async updateCartItemQuantity(itemId: string, quantity: number) {
    return prisma.cartItem.update({
      where: { id: itemId },
      data:  { quantity },
    });
  },

  async saveCartItem(customerId: string, shopId: string, data: {
    menuItemId: string;
    variantId?: string | null;
    dealId?: string | null;
    dealSnapshot?: Array<{
      menuItemId: string; name: string; quantity: number;
      unitPrice: number; variantName?: string;
    }> | null;
    name: string;
    sizeName?: string | null;
    unitPrice: number;
    quantity: number;
    notes?: string | null;
    selectedModifiers?: Array<{
      groupId: string; groupName: string;
      optionId: string; optionName: string; priceAdjustment: number;
    }>;
  }) {
    const notes = data.notes?.trim() || null;
    return prisma.$transaction(async (tx) => {
      // Serialize concurrent adds, including the first add to an empty cart.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${customerId}, 0))`;
      const previous = await tx.cart.findUnique({ where: { customerId } });
      if (previous && previous.shopId !== shopId) {
        await tx.cart.delete({ where: { id: previous.id } });
      }
      const cart = await tx.cart.upsert({
        where: { customerId },
        create: { customerId, shopId },
        update: { updatedAt: new Date() },
      });
      const criteria = data.dealId
        ? { dealId: data.dealId }
        : { dealId: null, menuItemId: data.menuItemId, variantId: data.variantId ?? null };
      const candidates = await tx.cartItem.findMany({
        where: { cartId: cart.id, ...criteria },
        orderBy: { createdAt: "asc" },
      });
      const selectedModifiers = data.selectedModifiers ?? [];
      const key = modifierKey(selectedModifiers);
      const existing = candidates.find((line) =>
        (line.notes?.trim() || null) === notes &&
        modifierKey(line.selectedModifiers) === key &&
        (!data.dealId || JSON.stringify(line.dealSnapshot ?? null) === JSON.stringify(data.dealSnapshot ?? null))
      );
      const snapshot = {
        name:              data.name,
        sizeName:          data.sizeName ?? null,
        unitPrice:         data.unitPrice,
        notes,
        selectedModifiers,
      };
      return existing
        ? tx.cartItem.update({
          where: { id: existing.id },
          data: { ...snapshot, quantity: { increment: data.quantity } },
        })
        : tx.cartItem.create({
          data: {
            ...snapshot,
            cartId: cart.id,
            menuItemId: data.menuItemId,
            variantId: data.variantId ?? null,
            dealId: data.dealId ?? null,
            dealSnapshot: data.dealSnapshot ?? undefined,
            quantity: data.quantity,
          },
        });
    });
  },

  async findCartItemById(cartId: string, itemId: string) {
    return prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
    });
  },

  async createReorderCart(customerId: string, shopId: string, items: Prisma.CartItemCreateWithoutCartInput[]) {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${customerId}, 0))`;
      const previous = await tx.cart.findUnique({ where: { customerId }, select: { id: true, _count: { select: { items: true } } } });
      if (previous?._count.items) {
        throw new AppError("Your cart already has items. Review or clear it before ordering again.", 409, "CART_NOT_EMPTY");
      }
      if (previous) await tx.cart.delete({ where: { id: previous.id } });
      await tx.cart.create({ data: { customerId, shopId, items: { create: items } } });
    });
  },

  async deleteCartItem(itemId: string) {
    return prisma.cartItem.delete({ where: { id: itemId } });
  },

  async countCartItems(cartId: string) {
    return prisma.cartItem.count({ where: { cartId } });
  },

  async deleteCartItemsByShop(cartId: string, itemId: string) {
    return prisma.cartItem.deleteMany({
      where: { id: itemId, cartId },
    });
  },
};
