import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const reviewInclude = {
  customer: {
    select: {
      profile: {
        select: { fullName: true, avatarUrl: true },
      },
    },
  },
} as const;

export const ReviewsRepository = {
  async create(data: Prisma.ReviewCreateInput) {
    return prisma.review.create({ data });
  },

  async findByOrderAndCustomer(orderId: string, customerId: string) {
    return prisma.review.findUnique({
      where: { orderId_customerId: { orderId, customerId } },
    });
  },

  async findById(id: string) {
    return prisma.review.findUnique({ where: { id }, include: reviewInclude });
  },

  async findByShop(shopId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where: { shopId },
        include: reviewInclude,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.review.count({ where: { shopId } }),
    ]);
    return { reviews, total };
  },

  async getRatingStats(shopId: string) {
    const reviews = await prisma.review.findMany({
      where: { shopId },
      select: { rating: true },
    });
    const total = reviews.length;
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
      sum += r.rating;
    }
    return {
      average: total > 0 ? sum / total : 0,
      total,
      distribution,
    };
  },
};
