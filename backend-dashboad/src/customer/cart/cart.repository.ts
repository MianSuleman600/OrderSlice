// src/customer/cart/cart.repository.ts
//
// Data-access layer for customer cart management.

import { prisma } from "../../config/prisma.js";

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
      where:  { id: shopId },
      select: { status: true, isAcceptingOrders: true },
    });
  },

  async deleteCart(cartId: string) {
    return prisma.cart.delete({ where: { id: cartId } });
  },

  async upsertCart(customerId: string, shopId: string) {
    return prisma.cart.upsert({
      where:  { customerId },
      create: { customerId, shopId },
      update: { updatedAt: new Date() },
    });
  },

  async findCartItem(cartId: string, menuItemId: string, variantId: string | null) {
    return prisma.cartItem.findFirst({
      where: { cartId, menuItemId, variantId: variantId ?? null },
    });
  },

  async findCartItemByDeal(cartId: string, dealId: string) {
    return prisma.cartItem.findFirst({
      where: { cartId, dealId },
    });
  },

  async updateCartItemQuantity(itemId: string, quantity: number) {
    return prisma.cartItem.update({
      where: { id: itemId },
      data:  { quantity },
    });
  },

  async createCartItem(data: {
    cartId: string;
    menuItemId: string;
    variantId?: string | null;
    dealId?: string | null;
    name: string;
    sizeName?: string | null;
    unitPrice: number;
    quantity: number;
    notes?: string | null;
    dealSnapshot?: Array<{ menuItemId: string; name: string; quantity: number; unitPrice: number; variantName?: string }> | null;
  }) {
    return prisma.cartItem.create({
      data: {
        cartId:     data.cartId,
        menuItemId: data.menuItemId,
        variantId:  data.variantId ?? null,
        dealId:     data.dealId ?? null,
        name:       data.name,
        sizeName:   data.sizeName ?? null,
        unitPrice:  data.unitPrice,
        quantity:   data.quantity,
        notes:      data.notes ?? null,
        dealSnapshot: data.dealSnapshot ?? undefined,
      },
    });
  },

  async findCartItemById(cartId: string, itemId: string) {
    return prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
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
