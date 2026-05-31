// src/admin/plans/plans.repository.ts
//
// Data-access layer for shop plans. Delegates all DB access to Prisma.

import { prisma } from "../../config/prisma.js";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export const PlansRepository = {
  transaction: prisma.$transaction.bind(prisma),

  async findPlanByShopId(shopId: string, tx?: TxClient) {
    const client = tx ?? prisma;
    return (client as any).shopPlan.findUnique({ where: { shopId } });
  },

  async upsertPlan(
    shopId: string,
    data: Record<string, unknown>,
    tx?: TxClient,
  ) {
    const client = tx ?? prisma;
    return (client as any).shopPlan.upsert({
      where: { shopId },
      create: { shopId, ...data },
      update: { ...data, assignedAt: new Date() },
    });
  },

  async updatePlanLimits(
    shopId: string,
    limits: Record<string, unknown>,
    tx?: TxClient,
  ) {
    const client = tx ?? prisma;
    return (client as any).shopPlan.update({
      where: { shopId },
      data: limits,
    });
  },

  async createHistory(data: Record<string, unknown>, tx?: TxClient) {
    const client = tx ?? prisma;
    return (client as any).planHistory.create({ data });
  },

  async findHistoryByShopId(shopId: string, limit = 20) {
    return prisma.planHistory.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  async findShopById(shopId: string) {
    return prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        profile: { select: { shopName: true } },
        ShopPlan: true,
      },
    });
  },

  async findAllShopsWithPlans() {
    return prisma.shop.findMany({
      include: {
        profile: { select: { shopName: true } },
        owner:   { select: { fullName: true, user: { select: { email: true } } } },
        ShopPlan: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
