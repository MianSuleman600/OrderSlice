import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

export const CommentsRepository = {
  /** All comments for a single order within a shop, oldest-first. */
  async findManyByOrder(shopId: string, orderId: string) {
    return prisma.orderComment.findMany({
      where: { shopId, orderId },
      orderBy: { createdAt: "asc" },
    });
  },

  /** Most recent comments across the whole shop, newest-first. */
  async findRecentByShop(shopId: string, take = 100) {
    return prisma.orderComment.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take,
    });
  },

  async create(data: Prisma.OrderCommentUncheckedCreateInput) {
    return prisma.orderComment.create({ data });
  },

  /** Confirms an order belongs to the shop (multi-tenancy guard). */
  async orderBelongsToShop(orderId: string, shopId: string): Promise<boolean> {
    const order = await prisma.order.findFirst({
      where: { id: orderId, shopId },
      select: { id: true },
    });
    return Boolean(order);
  },

  /** Confirms an order belongs to a specific customer (for customer-facing API). */
  async orderBelongsToShopByCustomer(orderId: string, customerId: string): Promise<boolean> {
    const order = await prisma.order.findFirst({
      where: { id: orderId, customerId },
      select: { id: true, shopId: true },
    });
    return Boolean(order);
  },

  /** Get the customerId for an order (used to target socket rooms). */
  async getOrderCustomer(orderId: string): Promise<{ customerId: string | null } | null> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { customerId: true },
    });
    return order;
  },
};
