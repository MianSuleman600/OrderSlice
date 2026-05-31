// src/features/orders/orders.repository.ts
//
// Data access layer for orders — all Prisma queries in one place.
// The service layer calls these methods instead of touching Prisma directly.

import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import type { OrderStatus } from "./orders.enums.js";
import type { OrderType } from "./orders.enums.js";

// ── Include shape (shared across all order queries) ──────────────────────────

export const orderInclude = {
  items: true,
  customer: {
    include: {
      profile: {
        include: { user: { select: { email: true } } },
      },
    },
  },
  address: {
    select: {
      id:           true,
      label:        true,
      addressLine1: true,
      addressLine2: true,
      city:         true,
      latitude:     true,
      longitude:    true,
      isDefault:    true,
    },
  },
  paymentTransactions: {
    orderBy: { createdAt: "desc" },
    take: 1,
  },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

// ── Repository ──────────────────────────────────────────────────────────────

export const OrdersRepository = {
  async findById(shopId: string, orderId: string): Promise<OrderWithRelations | null> {
    return prisma.order.findFirst({
      where:   { id: orderId, shopId },
      include: orderInclude,
    });
  },

  async findMany(
    shopId: string,
    filters: {
      status?:    string;
      orderType?: string;
      customerId?: string;
      page:       number;
      limit:      number;
    },
  ) {
    const where: Prisma.OrderWhereInput = {
      shopId,
      ...(filters.status    ? { status: filters.status as OrderStatus }       : {}),
      ...(filters.orderType ? { orderType: filters.orderType as OrderType } : {}),
      ...(filters.customerId ? { customerId: filters.customerId } : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: "desc" },
        skip:    (filters.page - 1) * filters.limit,
        take:    filters.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, total };
  },

  async findShop(shopId: string) {
    return prisma.shop.findUnique({
      where:  { id: shopId },
      select: {
        status:            true,
        isAcceptingOrders: true,
        settings: {
          select: {
            timezone:                     true,
            openingMinutes:               true,
            closingMinutes:               true,
            latitude:                     true,
            longitude:                    true,
            serviceRadiusKm:              true,
            autoAcceptOrders:             true,
            minOrderAmount:               true,
            enabledPaymentMethods:        true,
            autoAcceptThresholdPerHour:   true,
            maxConcurrentOrders:          true,
            orderRejectionTimeoutMinutes: true,
            enableLoyaltyProgram:         true,
            pointsPerRupee:               true,
            pointsRedemptionThreshold:    true,
            pointsRedemptionValue:        true,
            loyaltyMinOrderValue:         true,
          },
        },
      },
    });
  },

  async findOrderForUpdate(
    tx: Prisma.TransactionClient,
    shopId: string,
    orderId: string,
  ) {
    // Pessimistic lock — prevents concurrent status updates
    const rows = await tx.$queryRaw<{ id: string; status: string }[]>`
      SELECT id, status FROM "Order"
      WHERE id     = ${orderId}
        AND "shopId" = ${shopId}
      FOR UPDATE
    `;
    return rows[0] ?? null;
  },

  async updateStatus(
    tx:        Prisma.TransactionClient,
    orderId:   string,
    status:    string,
    extraData: Record<string, unknown> = {},
  ) {
    return tx.order.update({
      where:   { id: orderId },
      data:    { status: status as OrderStatus, ...extraData },
      include: orderInclude,
    });
  },

  async countByShop(shopId: string, filters?: { status?: string }) {
    const where: Prisma.OrderWhereInput = {
      shopId,
      ...(filters?.status ? { status: filters.status as OrderStatus } : {}),
    };
    return prisma.order.count({ where });
  },
};
