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

  /** Server-side menu item lookup, scoped to the shop. Source of truth for price/name. */
  async findMenuItem(shopId: string, menuItemId: string) {
    return prisma.menuItem.findFirst({
      where:  { id: menuItemId, shopId },
      select: { id: true, name: true, isActive: true, hasVariants: true, sellingPrice: true },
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
          where:  { isAvailable: true },
          select: { id: true, name: true, priceAdjustment: true, isAvailable: true },
        },
      },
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

  async createCartItem(data: {
    cartId: string;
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
    return prisma.cartItem.create({
      data: {
        cartId:            data.cartId,
        menuItemId:        data.menuItemId,
        variantId:         data.variantId ?? null,
        dealId:            data.dealId ?? null,
        dealSnapshot:      data.dealSnapshot ?? undefined,
        name:              data.name,
        sizeName:          data.sizeName ?? null,
        unitPrice:         data.unitPrice,
        quantity:          data.quantity,
        notes:             data.notes ?? null,
        selectedModifiers: data.selectedModifiers ?? [],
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
