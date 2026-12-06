// src/customer/orders/orders.repository.ts
import { orderImageSelect } from "../../features/Upload/media.order.js";
//
// Data-access layer for customer order placement and history.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

const cartWithItemsInclude = {
  items: true,
  shop: {
    select: {
      id: true,
      isAcceptingOrders: true,
      profile: { select: { shopName: true } },
      settings: {
        select: {
          timezone:                     true,
          openingMinutes:               true,
          closingMinutes:               true,
          latitude:                     true,
          longitude:                    true,
          serviceRadiusKm:              true,
          minOrderAmount:               true,
          enabledPaymentMethods:        true,
          maxConcurrentOrders:          true,
          enableLoyaltyProgram:         true,
          pointsPerRupee:               true,
          pointsRedemptionThreshold:    true,
          pointsRedemptionValue:        true,
          loyaltyMinOrderValue:         true,
          taxRate:                      true,
          deliveryFee:                  true,
          freeDeliveryMin:              true,
          allowPreOrders:               true,
          autoAcceptOrders:             true,
          autoAcceptThresholdPerHour:   true,
        },
      },
    },
  },
} as const;

export const CustomerOrdersRepository = {
  transaction: prisma.$transaction.bind(prisma),

  async findCartWithItems(customerId: string) {
    return prisma.cart.findUnique({
      where:   { customerId },
      include: cartWithItemsInclude,
    });
  },

  async findAddress(customerId: string, addressId: string) {
    return prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
  },

  /** Load menu items by id, scoped to a shop, for server-side re-pricing. */
  async findMenuItemsInTx(tx: Prisma.TransactionClient, shopId: string, menuItemIds: string[]) {
    if (menuItemIds.length === 0) return [];
    return tx.menuItem.findMany({
      where:  { shopId, id: { in: menuItemIds } },
      select: { ...orderImageSelect, id: true, name: true, hasVariants: true, isActive: true, deletedAt: true, sellingPrice: true },
    });
  },

  /** Load active modifier groups and options for items in this cart for server-side re-pricing. */
  async findModifierGroupsByMenuItemIdsInTx(tx: Prisma.TransactionClient, shopId: string, menuItemIds: string[]) {
    if (menuItemIds.length === 0) return [];
    return tx.modifierGroup.findMany({
      where:  { shopId, isActive: true, menuItemId: { in: menuItemIds } },
      select: {
        id: true,
        menuItemId: true,
        name: true,
        options: {
          select: { id: true, name: true, priceAdjustment: true, isAvailable: true },
        },
      },
    });
  },

  /** Load variants by id, scoped to a shop, for server-side re-pricing. */
  async findVariantsInTx(tx: Prisma.TransactionClient, shopId: string, variantIds: string[]) {
    if (variantIds.length === 0) return [];
    return tx.variant.findMany({
      where:  { shopId, id: { in: variantIds } },
      select: { id: true, menuItemId: true, sizeName: true, isAvailable: true, sellingPrice: true },
    });
  },

  async createOrderInTx(tx: Prisma.TransactionClient, data: Prisma.OrderCreateInput) {
    return tx.order.create({ data });
  },

  async createOrderItemsInTx(tx: Prisma.TransactionClient, data: Prisma.OrderItemCreateManyInput[]) {
    return tx.orderItem.createMany({ data });
  },

  async createNotificationInTx(tx: Prisma.TransactionClient, data: Prisma.NotificationCreateInput) {
    return tx.notification.create({ data });
  },

  async deleteCartInTx(tx: Prisma.TransactionClient, cartId: string) {
    return tx.cart.delete({ where: { id: cartId } });
  },

  async findOrders(customerId: string, limit: number, offset: number) {
    return prisma.order.findMany({
      where:   { customerId },
      include: {
        items: { select: { name: true, sizeName: true, quantity: true, subtotal: true } },
        shop:  {
          select: {
            profile: { select: { shopName: true, logoUrl: true, slug: true } },
          },
        },
        paymentTransactions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true, provider: true, transactionId: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take:    limit,
      skip:    offset,
    });
  },

  async countOrders(customerId: string) {
    return prisma.order.count({ where: { customerId } });
  },

  async findOrderById(customerId: string, orderId: string) {
    return prisma.order.findFirst({
      where:   { id: orderId, customerId },
      include: {
        items:   true,
        address: true,
        shop:    {
          select: {
            profile: { select: { shopName: true, logoUrl: true, slug: true, supportPhone: true } },
          },
        },
        paymentTransactions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
  },
};
