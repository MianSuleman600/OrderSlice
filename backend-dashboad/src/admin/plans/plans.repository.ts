import { prisma } from "../../config/prisma.js";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export const PlansRepository = {
  transaction: prisma.$transaction.bind(prisma),

  async findSubscriptionByShopId(shopId: string, tx?: TxClient) {
    const client = tx ?? prisma;
    return (client as any).subscription.findUnique({ where: { shopId } });
  },

  async upsertSubscription(
    shopId: string,
    data: Record<string, unknown>,
    tx?: TxClient,
  ) {
    const client = tx ?? prisma;
    return (client as any).subscription.upsert({
      where: { shopId },
      create: { shopId, ...data },
      update: { ...data },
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
        subscription: true,
      },
    });
  },

  async findAllShopsWithPlans(params: { skip: number; take: number }) {
    const [rows, total] = await prisma.$transaction([
      prisma.shop.findMany({
        skip: params.skip,
        take: params.take,
        include: {
          profile: { select: { shopName: true } },
          owner:   { select: { fullName: true, user: { select: { email: true } } } },
          subscription: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.shop.count(),
    ]);
    return { rows, total };
  },

  async findAllSubscriptions(params: { skip: number; take: number; status?: string }) {
    const where: Record<string, unknown> = {};
    if (params.status) where.status = params.status;
    const [rows, total] = await prisma.$transaction([
      prisma.subscription.findMany({
        where: where as any,
        skip: params.skip,
        take: params.take,
        orderBy: { currentPeriodEnd: "asc" },
        include: { shop: { include: { profile: true } } },
      }),
      prisma.subscription.count({ where: where as any }),
    ]);
    return { rows, total };
  },
};
