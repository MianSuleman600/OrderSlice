import { prisma } from "../../config/prisma.js";

// Bound rows pulled into a single CSV export to protect server memory.
const REPORT_ROW_CAP = 20_000;

export const AdminReportsRepository = {
  async countShops(shopId?: string) { return prisma.shop.count(shopId ? { where: { id: shopId } } : undefined); },
  async countLeads() { return prisma.lead.count(); },
  async countOrders(shopId?: string) { return prisma.order.count(shopId ? { where: { shopId } } : undefined); },
  async countDeliveredOrders(shopId?: string) {
    const where: Record<string, unknown> = { status: "delivered" };
    if (shopId) where.shopId = shopId;
    return prisma.order.count({ where: where as any });
  },
  async countActiveSubscriptions(shopId?: string) {
    const where: Record<string, unknown> = { status: "active" };
    if (shopId) where.shopId = shopId;
    return prisma.subscription.count({ where: where as any });
  },

  async findShopsWithOwners(shopId?: string) {
    return prisma.shop.findMany({
      where: shopId ? { id: shopId } : undefined,
      include: { profile: { select: { shopName: true } }, owner: { include: { user: { select: { email: true } } } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },

  async findAllLeads() {
    return prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: REPORT_ROW_CAP });
  },

  async findOrdersWithShopAndCustomer(shopId?: string) {
    return prisma.order.findMany({
      where: shopId ? { shopId } : undefined,
      include: { shop: { include: { profile: { select: { shopName: true } } } }, customer: { include: { profile: true } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },

  async findDeliveredOrdersWithItems(shopId?: string) {
    const where: Record<string, unknown> = { status: "delivered" };
    if (shopId) where.shopId = shopId;
    return prisma.order.findMany({
      where: where as any,
      include: { shop: { include: { profile: { select: { shopName: true } } } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },

  async findSubscriptionsWithShop(shopId?: string) {
    return prisma.subscription.findMany({
      where: shopId ? { shopId } : undefined,
      include: { shop: { include: { profile: { select: { shopName: true } } } } },
      orderBy: { createdAt: "desc" },
      take: REPORT_ROW_CAP,
    });
  },
};
