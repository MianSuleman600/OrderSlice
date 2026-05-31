// src/features/shop/shop.repository.ts
//
// Data-access layer for shop profile & settings.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const ShopRepository = {
  async findById(shopId: string) {
    return prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        profile: true,
        settings: true,
        lead: true,
      },
    });
  },

  async findByIdSelect(shopId: string) {
    return prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true },
    });
  },

  async updateOrderIntake(shopId: string, isAcceptingOrders: boolean) {
    return prisma.shop.update({
      where: { id: shopId },
      data: {
        isAcceptingOrders,
        ordersPausedAt: isAcceptingOrders ? null : new Date(),
      },
    });
  },

  async upsertProfile(
    tx: Prisma.TransactionClient,
    shopId: string,
    update: Record<string, unknown>,
    create: Record<string, unknown> & { shopName: string },
  ) {
    return tx.shopProfile.upsert({
      where: { shopId },
      update,
      create: { shopId, ...create } as any,
    });
  },

  async upsertSettings(
    tx: Prisma.TransactionClient,
    shopId: string,
    update: Record<string, unknown>,
    create: Record<string, unknown>,
  ) {
    return tx.shopSettings.upsert({
      where: { shopId },
      update,
      create: { shopId, ...create },
    });
  },

  transaction: prisma.$transaction.bind(prisma),
};
